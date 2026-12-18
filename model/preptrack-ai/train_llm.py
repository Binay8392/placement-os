"""Optional GPU experiment: QLoRA-tune an open-weight placement assistant.

The browser Core model does not depend on this script. --prepare-only is
CPU-only; --train intentionally requires CUDA and downloads base weights.
"""
import argparse
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
BASE = "Qwen/Qwen2.5-1.5B-Instruct"
SYSTEM = ("You are PrepTrack AI, a placement preparation tutor. Explain concepts "
          "accurately with examples and complexity when applicable. Never claim to "
          "run code or verify a current company test pattern unless evidence is provided. "
          "Say when uncertain; do not invent facts.")

def prepare(output):
    corpus = json.loads((HERE / "dataset.json").read_text())
    # Identity examples describe the retrieval model, not this experimental LLM.
    topics = {item["id"]: item for item in corpus if item["id"] != "preptrack-identity"}
    def chat(q, topic):
        return {"messages": [{"role": "system", "content": SYSTEM},
                             {"role": "user", "content": q},
                             {"role": "assistant", "content": topic["answer"]}]}
    train = [chat(q, topic) for topic in topics.values() for q in topic["questions"]]
    development = sum([json.loads((HERE / name).read_text()) for name in
                       ("evaluation.json", "expanded-validation.json")], [])
    validation = [chat(item["question"], topics[item["expected"]])
                  for item in development if item["expected"] in topics]
    training_questions = {row["messages"][1]["content"].casefold() for row in train}
    assert all(row["messages"][1]["content"].casefold() not in training_questions for row in validation)
    for name in ("holdout.json", "expanded-holdout.json"):
        assert not any(item["question"].casefold() in training_questions for item in json.loads((HERE / name).read_text()))
    output.mkdir(parents=True, exist_ok=True)
    for name, rows in [("train", train), ("validation", validation)]:
        path = output / (name + ".jsonl")
        path.write_text("".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows), encoding="utf-8")
    print(f"Prepared {len(train)} training and {len(validation)} validation conversations.")
    return train, validation

def run_training(output, epochs, max_length, revision):
    import torch
    if not torch.cuda.is_available():
        raise SystemExit("A compatible CUDA GPU is required. Use --prepare-only without a GPU.")
    from datasets import Dataset
    from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
    from transformers import (AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig,
                              DataCollatorForSeq2Seq, Trainer, TrainingArguments, set_seed)
    set_seed(42)
    train, validation = prepare(output)
    tokenizer = AutoTokenizer.from_pretrained(BASE, revision=revision, trust_remote_code=False)
    if tokenizer.pad_token_id is None:
        tokenizer.pad_token = tokenizer.eos_token
    tokenizer.padding_side = "right"
    compute_dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
    quantization = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",
                                      bnb_4bit_use_double_quant=True,
                                      bnb_4bit_compute_dtype=compute_dtype)
    model = AutoModelForCausalLM.from_pretrained(
        BASE, revision=revision, trust_remote_code=False, device_map={"": 0},
        quantization_config=quantization, torch_dtype=compute_dtype)
    model.config.use_cache = False
    model = prepare_model_for_kbit_training(model)
    model = get_peft_model(model, LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05,
                                              target_modules="all-linear", bias="none",
                                              task_type="CAUSAL_LM"))
    model.print_trainable_parameters()
    def encode(row):
        prefix = tokenizer.apply_chat_template(row["messages"][:-1], tokenize=True,
                                               add_generation_prompt=True)
        whole = tokenizer.apply_chat_template(row["messages"], tokenize=True,
                                              add_generation_prompt=False)
        if whole[:len(prefix)] != prefix:
            raise ValueError("Unexpected chat template; cannot mask user/system labels safely.")
        if len(whole) > max_length:
            raise ValueError("Conversation exceeds --max-length; increase it rather than cutting labels.")
        return {"input_ids": whole, "attention_mask": [1] * len(whole),
                "labels": [-100] * len(prefix) + whole[len(prefix):]}
    train_set = Dataset.from_list([encode(row) for row in train])
    val_set = Dataset.from_list([encode(row) for row in validation])
    args = TrainingArguments(
        output_dir=str(output / "checkpoints"), num_train_epochs=epochs,
        per_device_train_batch_size=1, gradient_accumulation_steps=8,
        per_device_eval_batch_size=1, learning_rate=1e-4,
        gradient_checkpointing=True, logging_steps=10, eval_strategy="epoch",
        save_strategy="epoch", save_total_limit=1, report_to="none",
        bf16=compute_dtype == torch.bfloat16, fp16=compute_dtype == torch.float16,
        optim="paged_adamw_8bit", seed=42)
    trainer = Trainer(model=model, args=args, train_dataset=train_set, eval_dataset=val_set,
                      processing_class=tokenizer,
                      data_collator=DataCollatorForSeq2Seq(tokenizer, label_pad_token_id=-100))
    trainer.train()
    metrics = trainer.evaluate()
    adapter = output / "adapter"
    trainer.save_model(str(adapter))
    tokenizer.save_pretrained(adapter)
    (output / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n")
    print(f"Saved experimental adapter at {adapter}. Compare on holdout.json before serving.")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--prepare-only", action="store_true")
    mode.add_argument("--train", action="store_true")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--epochs", type=int, default=2)
    parser.add_argument("--max-length", type=int, default=1024)
    parser.add_argument("--revision", default="main", help="Pin a verified model commit for reproducible training.")
    args = parser.parse_args()
    if args.epochs < 1 or args.max_length < 128:
        parser.error("Use at least one epoch and max length >=128")
    if args.train:
        if (args.output / "adapter").exists() or (args.output / "checkpoints").exists():
            parser.error("Choose an unused output directory to avoid overwriting training artifacts.")
        run_training(args.output, args.epochs, args.max_length, args.revision)
    else:
        prepare(args.output)

if __name__ == "__main__":
    main()
