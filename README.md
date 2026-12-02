# ☁️ ASKCloud

### Serverless Random Question & Answer Platform

ASKCloud is a cloud-powered educational platform that allows users to explore questions across different categories, test their knowledge through interactive quizzes, and track their learning progress.

The application uses AWS serverless architecture to deliver questions dynamically through an HTTP API without managing dedicated servers.

---

## ✨ Features

- Random question and answer generation
- 4,157 questions across multiple categories
- Easy, Medium and Hard difficulty levels
- Interactive multiple-choice quizzes
- Timed quiz challenges
- Answer reveal functionality
- Performance tracking
- Responsive and user-friendly interface
- Serverless AWS backend
- REST-style API integration

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[User Browser] --> B[Frontend Website]
    B --> C[Amazon API Gateway]
    C --> D[AWS Lambda]
    D --> E[Amazon S3]
    E --> D
    D --> C
    C --> B
    D --> F[Amazon CloudWatch]
```

## 🛠️ Technology Stack

| Technology | Purpose |
|------------|---------|
| HTML5 | Website structure |
| CSS3 | Styling and responsive design |
| JavaScript | Frontend functionality |
| Python | Backend and dataset processing |
| AWS Lambda | Serverless computing |
| Amazon API Gateway | HTTP API management |
| Amazon S3 | Dataset storage |
| Amazon CloudWatch | Monitoring and logging |
| Git & GitHub | Version control |
| VS Code | Development environment |
| GitHub Pages | Planned frontend hosting |

## 📂 Project Structure

```text
ASKCloud/
├── index.html
├── style.css
├── script.js
├── main.py
├── collect_dataset.py
├── validate_dataset.py
├── questions.json
├── questions_cleaned.json
└── README.md
```

## ⚙️ How It Works

1. The user selects a category and difficulty level.
2. The frontend sends an HTTP GET request.
3. Amazon API Gateway invokes AWS Lambda.
4. Lambda retrieves the question dataset from Amazon S3.
5. A random matching question is selected.
6. The API returns a JSON response.
7. The frontend displays the question and answer.

## 🔌 API Documentation

### HTTP Method

`GET`

### Endpoint

`/question`

### Query Parameters

| Parameter | Description | Required |
|-----------|-------------|----------|
| category | Question category | No |
| difficulty | easy, medium or hard | No |

### Example Request

```http
GET /question?category=Science&difficulty=easy
```

### Example Response

```json
{
  "id": "q_0001",
  "question": "Which planet is known as the Red Planet?",
  "answer": "Mars",
  "category": "Science",
  "difficulty": "easy",
  "type": "multiple",
  "incorrect_answers": [
    "Earth",
    "Venus",
    "Jupiter"
  ]
}
```

The response above is illustrative.

## 📊 Dataset Statistics

| Difficulty | Questions |
|------------|----------:|
| Easy | 1,384 |
| Medium | 1,901 |
| Hard | 872 |
| Total | 4,157 |

Dataset source: [Open Trivia Database](https://opentdb.com/)

Question data is subject to the original dataset's licensing and attribution requirements.

## 🚀 Run Locally

1. Clone or download the repository.
2. Open the project folder in VS Code.
3. Install the Live Server extension.
4. Right-click `index.html`.
5. Select **Open with Live Server**.

The website requires an active AWS API endpoint and appropriate CORS configuration to retrieve questions.

## ☁️ Cloud Computing Concepts

- Serverless architecture
- Cloud object storage
- On-demand execution
- API management
- Event-driven computing
- Scalability
- Pay-as-you-go pricing
- Cloud monitoring

## 🔐 Security

- AWS IAM-based access management
- Private dataset storage
- HTTPS API communication
- Cross-Origin Resource Sharing (CORS)
- API request throttling

AWS credentials must never be committed to this repository.

## 🌐 Deployment

- Backend: AWS Lambda and Amazon API Gateway
- Storage: Amazon S3
- Frontend: GitHub Pages (planned)
- Future hosting option: AWS Amplify

## 🔮 Future Enhancements

- User authentication
- Global leaderboard
- Cloud-based user progress
- Personalized question recommendations
- AI-generated questions
- Automated deployment using AWS Amplify

## 🎓 Project Information

**Project Name:** ASKCloud

**Domain:** Cloud Computing

**Architecture:** Serverless Computing

**Cloud Provider:** Amazon Web Services (AWS)

**Project Type:** Academic Mini Project

## 🙏 Acknowledgements

- Amazon Web Services
- Open Trivia Database
- GitHub
- Visual Studio Code

---

### ASKCloud — Discover. Learn. Challenge.

Built with cloud technology and curiosity.
