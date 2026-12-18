"""Tune the classifier's centroid blend and abstention parameters on development
validation only. The final holdout and regression test files are not read."""
from itertools import product
import json
from train import HERE, build_model, vector, words

model = build_model()
idf = model["idf"]

def dot(a,b):
    return sum(weight * b.get(term, 0) for term, weight in a.items())

def scores(question):
    tokens = set(words(question))
    if not tokens:
        return 0, {}, {}
    coverage = len(tokens.intersection(idf)) / len(tokens)
    q = vector(question, idf)
    nearest = {}
    for item in model["vectors"]:
        score = dot(q, item["weights"])
        nearest[item["topic"]] = max(nearest.get(item["topic"], 0), score)
    centroid = {item["topic"]: dot(q, item["weights"]) for item in model["centroids"]}
    return coverage, nearest, centroid

def rank(nearest, centroid, blend):
    rankings = sorted(((topic, (1-blend)*score+blend*centroid[topic]) for topic, score in nearest.items()), key=lambda x:(-x[1],x[0]))
    if not rankings:
        return None, 0, 0
    return rankings[0][0], rankings[0][1], rankings[0][1]-(rankings[1][1] if len(rankings)>1 else 0)

def evaluate(rows, threshold, margin, min_coverage):
    counts = dict(correct=0, wrong=0, refused=0, negativeAccepted=0, negativeRefused=0)
    for expected, coverage, result in rows:
        label, score, gap = result
        accepted = label is not None and coverage >= min_coverage and score >= threshold and gap >= margin
        if expected is None:
            counts["negativeAccepted" if accepted else "negativeRefused"]+=1
        elif not accepted:
            counts["refused"]+=1
        elif label == expected:
            counts["correct"]+=1
        else:
            counts["wrong"]+=1
    return counts

train_questions = {q.casefold() for topic in json.loads((HERE/"dataset.json").read_text()) for q in topic["questions"]}
positive = sum([json.loads((HERE/name).read_text()) for name in ("evaluation.json","expanded-validation.json")], [])
negative = json.loads((HERE/"validation-negatives.json").read_text())
assert not any(row["question"].casefold() in train_questions for row in positive)
assert not any(q.casefold() in train_questions for q in negative)
data = [(row["expected"], *scores(row["question"])) for row in positive] + [(None,*scores(q)) for q in negative]
best=None
for blend in (0, .1, .2, .3, .4):
    rows=[(expected,coverage,rank(neighbors,centroids,blend)) for expected,coverage,neighbors,centroids in data]
    for threshold, margin, coverage in product((.34,.38,.42,.46,.50,.54,.58),(.05,.07,.09,.11,.13,.15),(.45,.5,.55,.6,.65)):
        result=evaluate(rows,threshold,margin,coverage)
        # Wrong-topic claims and out-of-domain false matches cost more than abstention.
        objective=result["correct"]-6*result["wrong"]-8*result["negativeAccepted"]
        order=(objective,-result["wrong"],-result["negativeAccepted"],result["correct"],margin,threshold)
        if best is None or order > best[0]:
            best=(order,dict(neighborBlend=round(1-blend,2),minSimilarity=threshold,minMargin=margin,minCoverage=coverage),result)
baseline_rows=[(expected,coverage,rank(neighbors,centroids,0)) for expected,coverage,neighbors,centroids in data]
baseline=evaluate(baseline_rows,.45,.08,.5)
report={"datasetSha256":model["datasetSha256"],"optimizedOn":"evaluation.json + expanded-validation.json + validation-negatives.json","validationPositiveCount":len(positive),"validationNegativeCount":len(negative),"baselineExpanded":baseline,"settings":best[1],"selected":best[2]}
(HERE/"calibration.json").write_text(json.dumps(report,indent=2)+"\n")
print(json.dumps(report,indent=2))
