
import json
from collections import Counter

with open("questions.json", "r", encoding="utf-8") as file:
    questions = json.load(file)

seen = set()
cleaned = []

for item in questions:
    question = item.get("question", "").strip()
    answer = item.get("answer", "").strip()

    if not question or not answer:
        continue

    if question.casefold() in seen:
        continue

    seen.add(question.casefold())

    item["id"] = f"q_{len(cleaned) + 1:04d}"
    item["question"] = question
    item["answer"] = answer
    item.setdefault("category", "General Knowledge")
    item.setdefault("difficulty", "unknown")
    item.setdefault("incorrect_answers", [])
    item.setdefault("type", "open-ended")

    cleaned.append(item)

with open("questions_cleaned.json", "w", encoding="utf-8") as file:
    json.dump(cleaned, file, indent=4, ensure_ascii=False)

print("\n===== ASKCloud Dataset Report =====")
print("Original questions:", len(questions))
print("Valid questions:", len(cleaned))
print("Removed questions:", len(questions) - len(cleaned))

print("\nCategories:")
for category, count in Counter(
    q["category"] for q in cleaned
).most_common():
    print(f"{category}: {count}")

print("\nDifficulty levels:")
for difficulty, count in Counter(
    q["difficulty"] for q in cleaned
).items():
    print(f"{difficulty}: {count}")

print("\nQuestion types:")
for kind, count in Counter(
    q["type"] for q in cleaned
).items():
    print(f"{kind}: {count}")

print("\nCleaned dataset saved successfully!")
