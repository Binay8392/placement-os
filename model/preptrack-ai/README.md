# PrepTrack AI Core v0.2

First-party, domain-specific **retrieval model**, not an instruction-tuned large language model. The app's default Core mode classifies standalone English placement questions using a fitted sparse TF-IDF nearest-neighbor model and returns the corresponding original curated explanation. The v0.2 assistant also creates structured study routines with a deterministic local planner; the underlying fitted retrieval model remains v0.1.0. It does not use a third-party LLM, run code, or persist chat history.

## Model card

- **Training source:** `dataset.json` — 279 original example questions and 59 topic responses covering DSA, Python, Java/C++, JavaScript, React, SQL, DBMS, OS, networks, aptitude, HR, resumes and placement practice. No student records or copied assessment questions.
- **Artifact:** `src/lib/preptrack-ai/model.generated.ts` — learned IDF feature weights, sparse example vectors, class labels, answer bank and SHA-256 of the corpus (approximately 104 KB uncompressed).
- **Runtime:** `src/lib/preptrack-ai/inference.ts` — cosine similarity, minimum recognized-token coverage and ambiguity rejection. Similarity is not a calibrated probability.
- **Evaluation:** 13 model, planner and route unit tests via Node 24+. The development validation set scored 49 correct / 59, 10 abstentions, 0 wrong-topic matches. The separate final paraphrase set scored 24 correct / 32, 8 abstentions, 0 wrong-topic matches; 16 unsupported/adversarial prompts also abstained. These small author-written tests do not establish broad accuracy. New, ambiguous or multi-topic prompts can be misclassified.
- **Privacy:** the Core inference path runs in the browser after lazy-loading the artifact from the site; it never calls an AI API or deducts server-side credits. Site authentication/asset loading still requires the normal application. Conversations are not carried between Core and Cloud AI.
- **Limitations:** English-only retrieval, fixed explanations, limited multi-turn study-plan adjustments only; no general conversational reasoning or actual code execution. Do not use it for high-stakes or live assessment answers. Company guidance is preparation advice, not verified current test patterns.

## Reproduce training

From the repository root:

```bash
python model/preptrack-ai/train.py
npm run test:preptrack-ai
```

Python 3.10+ with only its standard library is sufficient to train Core. Node 24+ runs the tests without extra packages. Add original topic examples and curated answers to the dataset and add genuinely new questions to a separate evaluation set before retraining. Do not add evaluation prompts to training. Review all answers for accuracy.

## Integration

The model is accessible from the normal `/ai-chat` page and the floating PrepTrack AI panel. Core is selected by default; Cloud AI is explicitly selectable and retains the existing authenticated client flow and 10 free messages/day. Switching clears the current transcript and draft so that local messages are never silently forwarded to a cloud provider. The floating panel is hidden on coding and game assessment routes.

The local study planner accepts ordinary requests such as "make a routine for me", defaults to 3 hours of study per day when no time is specified, and supports follow-up adjustments such as "2 hours daily, Python and SQL" and "Cognizant in 7 days." It derives time and subject choices only from the active local chat; it does not inspect account calendars or student progress. Breaks are outside the allocated study minutes. Basic greetings and model capability questions are also handled locally. The existing Coding Lab AI Coach and mock-interview functions are unchanged. No new Supabase keys, billing configuration, database migration, or server is needed for Core.

## Next milestone: PrepTrack AI LLM

The experimental QLoRA script can prepare data without a GPU:

```bash
python model/preptrack-ai/train_llm.py --prepare-only --output model/preptrack-ai/runs/llm-v1
```

For an actual generative model, use a CUDA environment (install a compatible PyTorch build), then:

```bash
pip install -r model/preptrack-ai/requirements-llm.txt
python model/preptrack-ai/train_llm.py --train --output model/preptrack-ai/runs/llm-v1
```

This targets [Qwen2.5-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) (Apache-2.0 base model) with 4-bit quantization and LoRA. Pin a model revision with `--revision` for reproducibility. The recipe uses assistant completion labels only. It writes a local adapter, tokenizer and validation loss, not a full independent foundation model. Only offline data preparation and Python syntax were tested here; GPU training, adapter loading, generation quality and production serving have not been executed. 274 examples is a small proof-of-concept corpus; expand it with reviewed, permitted, diverse training examples before claiming a production-grade LLM.

Do not commit model weights or credentials to this public repo. After training, evaluate the adapter against the untouched holdout and compare with the base model, including custom coding problems and out-of-domain requests. Then deploy the validated adapter on an appropriate inference host with a server-side authenticated API; swap the existing server AI provider only after testing access controls, rate limits, latency, cost and fallback behavior. No paid infrastructure has been provisioned here.

References: [Qwen model card](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct), [QLoRA integration](https://huggingface.co/docs/bitsandbytes/integrations), [chat templates](https://huggingface.co/docs/transformers/chat_templating).
