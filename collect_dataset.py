
import json
import urllib.request
import time
import html
import os

TARGET = 5000
FILE = "questions.json"
URL = "https://opentdb.com/api.php?amount=50"

questions = []
seen = set()

# Load existing questions
if os.path.exists(FILE):
    with open(FILE, "r", encoding="utf-8") as file:
        questions = json.load(file)

    seen = {
        item["question"].strip().casefold()
        for item in questions
    }

print(f"Existing questions: {len(questions)}")
print(f"Target questions: {TARGET}")
print("Starting dataset collection...\n")

failures = 0
empty_batches = 0

# Collect new questions
while len(questions) < TARGET:

    try:
        with urllib.request.urlopen(URL, timeout=30) as response:
            data = json.load(response)

        if data["response_code"] != 0:
            raise RuntimeError(
                f"API response code: {data['response_code']}"
            )

        previous_count = len(questions)

        for item in data["results"]:

            question = html.unescape(item["question"]).strip()
            key = question.casefold()

            # Skip duplicate questions
            if key in seen:
                continue

            seen.add(key)

            questions.append({
                "id": f"q_{len(questions) + 1:04d}",
                "question": question,
                "answer": html.unescape(
                    item["correct_answer"]
                ),
                "incorrect_answers": [
                    html.unescape(answer)
                    for answer in item["incorrect_answers"]
                ],
                "category": html.unescape(item["category"]),
                "difficulty": item["difficulty"],
                "type": item["type"],
                "source": "Open Trivia Database"
            })

            if len(questions) >= TARGET:
                break

        # Save progress safely
        with open(FILE + ".tmp", "w", encoding="utf-8") as file:
            json.dump(
                questions,
                file,
                indent=4,
                ensure_ascii=False
            )

        os.replace(FILE + ".tmp", FILE)

        percentage = len(questions) / TARGET * 100

        print(
            f"Collected: {len(questions)}/{TARGET} "
            f"({percentage:.1f}%)"
        )

        failures = 0

        if len(questions) == previous_count:
            empty_batches += 1
        else:
            empty_batches = 0

        if empty_batches >= 20:
            print("No new questions found. Progress saved.")
            break

        time.sleep(6)

    except Exception as error:
        failures += 1
        print(f"Error: {error}")

        if failures >= 10:
            print("Too many errors. Run again later.")
            break

        print("Retrying in 15 seconds...")
        time.sleep(15)

print("\n------------------------------")
print("ASKCloud Dataset Summary")
print("------------------------------")
print(f"Total questions: {len(questions)}")
print(f"Categories: {len(set(q['category'] for q in questions))}")
print(f"Saved file: {FILE}")
print("Source: Open Trivia Database")
print("------------------------------")
