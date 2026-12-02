
import random
import json

with open("questions.json", "r") as file:
    questions = json.load(file)

result = random.choice(questions)

print(json.dumps(result, indent=4))