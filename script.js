
// ==========================================
// ASKCloud — Frontend Application
// ==========================================

// AWS API Gateway endpoint

const API_URL =
    "https://tibtk3whv3.execute-api.ap-southeast-2.amazonaws.com/question";

const $ = (id) => document.getElementById(id);

// ==========================================
// Application State
// ==========================================

let currentQuestion = null;
let quizQuestion = null;

let round = 0;
let score = 0;
let seconds = 30;
let timerInterval = null;
let answered = false;
let quizActive = false;

let review = [];
let usedQuestions = new Set();

const QUIZ_LENGTH = 5;
const TIME_LIMIT = 30;

// ==========================================
// Category Graphics
// ==========================================

const categories = [
    {
        name: "General Knowledge",
        value: "General Knowledge",
        description: "Discover fascinating facts",
        graphic: `
            <circle cx="32" cy="32" r="27" fill="#b8cdb0"/>
            <path d="M14 19Q25 14 32 22Q39 14 50 19V46
            Q39 41 32 49Q25 41 14 46Z"
            fill="#f5efe6" stroke="#315c4c" stroke-width="2"/>
            <path d="M32 22V49" stroke="#315c4c" stroke-width="2"/>
        `
    },
    {
        name: "Science",
        value: "Science",
        description: "Explore the world of science",
        graphic: `
            <circle cx="32" cy="32" r="27" fill="#d8c4a4"/>
            <path d="M25 12H39M28 12V28L15 48
            Q13 53 20 53H44Q51 53 49 48L36 28V12"
            fill="#f5efe6" stroke="#315c4c" stroke-width="2"/>
            <path d="M21 40H43L48 49H16Z" fill="#8eaf88"/>
            <circle cx="29" cy="36" r="3" fill="#315c4c"/>
        `
    },
    {
        name: "Technology",
        value: "Science: Computers",
        description: "Computers and innovation",
        graphic: `
            <circle cx="32" cy="32" r="27" fill="#c9d2ad"/>
            <rect x="12" y="15" width="40" height="29"
            rx="4" fill="#315c4c"/>
            <rect x="16" y="19" width="32" height="21"
            rx="2" fill="#dce5d5"/>
            <path d="M8 49H56L51 54H13Z" fill="#315c4c"/>
            <path d="M26 25L21 30L26 35M38 25L43 30L38 35"
            fill="none" stroke="#315c4c" stroke-width="2"/>
        `
    },
    {
        name: "History",
        value: "History",
        description: "Travel through time",
        graphic: `
            <circle cx="32" cy="32" r="27" fill="#b8cdb0"/>
            <path d="M9 23L32 9L55 23Z" fill="#315c4c"/>
            <path d="M14 26H50V30H14Z" fill="#c4a477"/>
            <path d="M17 30H23V48H17ZM29 30H35V48H29Z
            M41 30H47V48H41Z" fill="#f5efe6"/>
            <path d="M11 48H53V54H11Z" fill="#315c4c"/>
        `
    },
    {
        name: "Geography",
        value: "Geography",
        description: "Discover our planet",
        graphic: `
            <circle cx="32" cy="32" r="27" fill="#d8c4a4"/>
            <circle cx="32" cy="29" r="21"
            fill="#b8cdb0" stroke="#315c4c" stroke-width="2"/>
            <ellipse cx="32" cy="29" rx="9" ry="21"
            fill="none" stroke="#315c4c" stroke-width="2"/>
            <path d="M11 29H53M16 17Q32 25 48 17
            M16 41Q32 33 48 41"
            fill="none" stroke="#315c4c" stroke-width="2"/>
            <path d="M32 50V56M22 56H42"
            stroke="#315c4c" stroke-width="3"/>
        `
    },
    {
        name: "Entertainment",
        value: "Entertainment",
        description: "Movies, music and gaming",
        graphic: `
            <circle cx="32" cy="32" r="27" fill="#c9d2ad"/>
            <rect x="12" y="23" width="40" height="29"
            rx="4" fill="#315c4c"/>
            <path d="M12 23L48 11L52 20L16 32Z"
            fill="#c4a477" stroke="#315c4c" stroke-width="2"/>
            <path d="M27 33L39 40L27 47Z" fill="#f5efe6"/>
        `
    },
    {
        name: "Sports",
        value: "Sports",
        description: "Challenge your sporting knowledge",
        graphic: `
            <circle cx="32" cy="32" r="27" fill="#d8c4a4"/>
            <circle cx="32" cy="32" r="21"
            fill="#f5efe6" stroke="#315c4c" stroke-width="2"/>
            <path d="M32 21L42 28L38 40H26L22 28Z"
            fill="#315c4c"/>
            <path d="M32 21V11M42 28L52 25
            M38 40L44 49M26 40L20 49M22 28L12 25"
            stroke="#315c4c" stroke-width="2"/>
        `
    },
    {
        name: "Animals",
        value: "Animals",
        description: "Explore the animal kingdom",
        graphic: `
            <circle cx="32" cy="32" r="27" fill="#b8cdb0"/>
            <g fill="#315c4c">
                <ellipse cx="17" cy="25" rx="6" ry="8"/>
                <ellipse cx="27" cy="16" rx="6" ry="8"/>
                <ellipse cx="39" cy="16" rx="6" ry="8"/>
                <ellipse cx="49" cy="25" rx="6" ry="8"/>
                <path d="M18 43Q18 35 32 29Q46 35 46 43
                Q46 53 32 48Q18 53 18 43Z"/>
            </g>
        `
    },
    {
        name: "Art",
        value: "Art",
        description: "Discover creativity and culture",
        graphic: `
            <circle cx="32" cy="32" r="27" fill="#c9d2ad"/>
            <path d="M32 10C5 10 7 48 28 52
            Q39 54 39 44Q35 37 44 37
            Q57 37 53 24Q48 10 32 10Z"
            fill="#f5efe6" stroke="#315c4c" stroke-width="2"/>
            <circle cx="22" cy="22" r="5" fill="#315c4c"/>
            <circle cx="35" cy="18" r="5" fill="#c4a477"/>
            <circle cx="18" cy="35" r="5" fill="#a54b40"/>
            <circle cx="30" cy="44" r="5" fill="#8eaf88"/>
        `
    }
];

// ==========================================
// Initialize Categories
// ==========================================

function initializeCategories() {

    const select = $("category");

    select.add(new Option("All categories", ""));

    categories.forEach((category) => {

        select.add(
            new Option(category.name, category.value)
        );

        const card = document.createElement("button");

        card.className = "topic-card";
        card.type = "button";

        card.innerHTML = `
            <svg viewBox="0 0 64 64" aria-hidden="true">
                ${category.graphic}
            </svg>
            <strong>${category.name}</strong>
            <span>${category.description}</span>
        `;

        card.addEventListener("click", () => {

            $("category").value = category.value;

            $("explore").scrollIntoView({
                behavior: "smooth"
            });

            generateQuestion();
        });

        $("topics").appendChild(card);
    });
}

// ==========================================
// AWS API Connection
// ==========================================

async function fetchQuestion(filters = null) {

    const params = new URLSearchParams();

    const category = filters
        ? filters.category
        : $("category").value;

    const difficulty = filters
        ? filters.difficulty
        : $("difficulty").value;

    if (category) {
        params.set("category", category);
    }

    if (difficulty) {
        params.set("difficulty", difficulty);
    }

    const query = params.toString();

    const url = query
        ? `${API_URL}?${query}`
        : API_URL;

    const controller = new AbortController();

    const timeout = setTimeout(
        () => controller.abort(),
        12000
    );

    try {

        const response = await fetch(url, {
            method: "GET",
            signal: controller.signal
        });

        if (response.status === 404) {
            throw new Error(
                "No questions found. Try different filters."
            );
        }

        if (response.status === 429) {
            throw new Error(
                "Too many requests. Wait a few seconds."
            );
        }

        if (!response.ok) {
            throw new Error(
                "The cloud service is temporarily unavailable."
            );
        }

        let data = await response.json();

        // Support Lambda response wrappers

        if (typeof data.body === "string") {
            data = JSON.parse(data.body);
        }

        if (typeof data.question === "object") {
            data = data.question;
        }

        if (
            typeof data.question !== "string" ||
            data.answer == null
        ) {
            throw new Error(
                "Unexpected response from the API."
            );
        }

        return {
            id: data.id || data.question,
            question: data.question,
            answer: String(data.answer),
            category: data.category || "General Knowledge",
            difficulty: data.difficulty || "Unknown",
            type: data.type || "open-ended",
            incorrect_answers: Array.isArray(
                data.incorrect_answers
            )
                ? data.incorrect_answers.map(String)
                : []
        };

    } catch (error) {

        if (error.name === "AbortError") {
            throw new Error(
                "Request timed out. Please try again."
            );
        }

        if (error instanceof TypeError) {
            throw new Error(
                "Unable to connect. Check your internet and AWS CORS settings."
            );
        }

        throw error;

    } finally {
        clearTimeout(timeout);
    }
}

// ==========================================
// Question Explorer
// ==========================================

async function generateQuestion() {

    if ($("next").disabled || quizActive) {
        return;
    }

    $("next").disabled = true;
    $("reveal").disabled = true;

    $("next").textContent = "Loading...";

    $("answer").hidden = true;
    $("error").textContent = "";

    $("question").textContent =
        "Finding your next discovery...";

    $("question").classList.add("loading");

    currentQuestion = null;

    try {

        currentQuestion = await fetchQuestion();

        $("meta").textContent =
            `${currentQuestion.category} · ${currentQuestion.difficulty}`;

        $("question").textContent =
            currentQuestion.question;

        $("answer").textContent =
            `Answer: ${currentQuestion.answer}`;

        $("reveal").disabled = false;

    } catch (error) {

        $("question").textContent =
            "Let's try that again.";

        $("error").textContent = error.message;

    } finally {

        $("question").classList.remove("loading");

        $("next").disabled = false;

        $("next").textContent = "Next question →";
    }
}

$("next").addEventListener(
    "click",
    generateQuestion
);

$("reveal").addEventListener("click", () => {

    if (!currentQuestion) return;

    const isHidden = $("answer").hidden;

    $("answer").hidden = !isHidden;

    $("reveal").textContent = isHidden
        ? "Hide answer"
        : "Reveal answer";
});

$("next").addEventListener("click", () => {
    $("reveal").textContent = "Reveal answer";
});

// ==========================================
// Shuffle Answer Options
// ==========================================

function shuffle(items) {

    const array = [...items];

    for (let i = array.length - 1; i > 0; i--) {

        const j = Math.floor(
            Math.random() * (i + 1)
        );

        [array[i], array[j]] =
            [array[j], array[i]];
    }

    return array;
}

// ==========================================
// Local Performance Storage
// ==========================================

const STORAGE_KEY = "askcloud_progress";

function loadProgress() {

    try {

        const saved = JSON.parse(
            localStorage.getItem(STORAGE_KEY)
        );

        if (
            saved &&
            Number.isFinite(saved.total) &&
            Number.isFinite(saved.correct) &&
            saved.total >= saved.correct &&
            saved.correct >= 0
        ) {
            return saved;
        }

    } catch (error) {
        console.warn("Progress could not be loaded.");
    }

    return {
        total: 0,
        correct: 0
    };
}

let performanceData = loadProgress();

function saveProgress() {

    try {

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(performanceData)
        );

    } catch (error) {
        console.warn("Progress could not be saved.");
    }
}

function updateDashboard() {

    const accuracy = performanceData.total
        ? Math.round(
            performanceData.correct /
            performanceData.total * 100
        )
        : 0;

    $("accuracy").textContent = `${accuracy}%`;

    $("total").textContent =
        `${performanceData.total} answered`;

    $("correct").textContent =
        `${performanceData.correct} correct`;

    $("ring").style.setProperty(
        "--angle",
        `${accuracy * 3.6}deg`
    );
}

$("reset").addEventListener("click", () => {

    const confirmed = confirm(
        "Do you want to reset your learning progress?"
    );

    if (!confirmed) return;

    performanceData = {
        total: 0,
        correct: 0
    };

    saveProgress();
    updateDashboard();
});

// ==========================================
// Quiz Mode
// ==========================================

let quizFilters = {};

async function startQuiz() {

    if (quizActive || $("next").disabled) return;

    quizActive = true;

    round = 0;
    score = 0;

    review = [];
    usedQuestions.clear();

    quizFilters = {
        category: $("category").value,
        difficulty: $("difficulty").value
    };

    $("start").disabled = true;
    $("start").hidden = true;
    $("next").disabled = true;

    $("results").replaceChildren();
    $("game").hidden = false;

    await loadQuizQuestion();
}

async function loadQuizQuestion() {

    clearInterval(timerInterval);

    answered = false;

    $("advance").hidden = true;
    $("feedback").textContent = "";

    $("options").replaceChildren();

    $("quizQuestion").textContent =
        "Preparing your question...";

    $("quizQuestion").classList.add("loading");

    $("timer").textContent = "--";
    $("timer").classList.remove("urgent");

    $("round").textContent =
        `Question ${round + 1} of ${QUIZ_LENGTH}`;

    $("bar").value = round;

    try {

        let validQuestion = null;

        // Limit retries to avoid excessive API requests.

        for (let attempt = 0; attempt < 5; attempt++) {

            const question = await fetchQuestion(
                quizFilters
            );

            const options = new Set([
                question.answer,
                ...question.incorrect_answers
            ]);

            if (
                options.size >= 2 &&
                !usedQuestions.has(question.id)
            ) {

                validQuestion = question;
                break;
            }

            if (attempt < 4) {
                await new Promise(
                    resolve => setTimeout(resolve, 600)
                );
            }
        }

        if (!validQuestion) {

            throw new Error(
                "Not enough quiz questions found. Try another category."
            );
        }

        quizQuestion = validQuestion;

        usedQuestions.add(quizQuestion.id);

        $("quizQuestion").textContent =
            quizQuestion.question;

        const options = shuffle([
            ...new Set([
                quizQuestion.answer,
                ...quizQuestion.incorrect_answers
            ])
        ]);

        options.forEach((option, index) => {

            const button = document.createElement(
                "button"
            );

            const letter = String.fromCharCode(
                65 + index
            );

            button.textContent =
                `${letter}. ${option}`;

            button.dataset.answer = option;

            button.addEventListener("click", () => {
                checkAnswer(option);
            });

            $("options").appendChild(button);
        });

        startTimer();

    } catch (error) {

        $("feedback").textContent = error.message;

        $("quizQuestion").textContent =
            "Quiz could not continue.";

        finishQuiz(true);

    } finally {

        $("quizQuestion").classList.remove(
            "loading"
        );
    }
}

// ==========================================
// Quiz Countdown Timer
// ==========================================

function startTimer() {

    clearInterval(timerInterval);

    seconds = TIME_LIMIT;

    const deadline =
        Date.now() + TIME_LIMIT * 1000;

    $("timer").textContent = `${seconds}s`;

    timerInterval = setInterval(() => {

        seconds = Math.max(
            0,
            Math.ceil(
                (deadline - Date.now()) / 1000
            )
        );

        $("timer").textContent = `${seconds}s`;

        if (seconds <= 10) {
            $("timer").classList.add("urgent");
        }

        if (seconds <= 0) {

            clearInterval(timerInterval);

            checkAnswer(null);
        }

    }, 250);
}

// ==========================================
// Check Quiz Answer
// ==========================================

function checkAnswer(selectedAnswer) {

    if (answered || !quizActive) return;

    answered = true;

    clearInterval(timerInterval);

    $("timer").classList.remove("urgent");

    const isCorrect =
        selectedAnswer === quizQuestion.answer;

    if (isCorrect) {

        score++;

        $("feedback").textContent =
            "Correct! Great work.";

        $("feedback").style.color = "#38734f";

    } else {

        $("feedback").textContent =
            selectedAnswer === null
                ? `Time's up! Answer: ${quizQuestion.answer}`
                : `Correct answer: ${quizQuestion.answer}`;

        $("feedback").style.color = "#a54b40";
    }

    const buttons = $("options").querySelectorAll(
        "button"
    );

    buttons.forEach((button) => {

        button.disabled = true;

        if (
            button.dataset.answer === quizQuestion.answer
        ) {

            button.classList.add("correct");

        } else if (
            button.dataset.answer === selectedAnswer
        ) {

            button.classList.add("wrong");
        }
    });

    review.push({
        question: quizQuestion.question,
        selected: selectedAnswer,
        answer: quizQuestion.answer,
        correct: isCorrect
    });

    performanceData.total++;

    if (isCorrect) {
        performanceData.correct++;
    }

    saveProgress();
    updateDashboard();

    $("bar").value = round + 1;

    $("advance").hidden = false;

    $("advance").textContent =
        round === QUIZ_LENGTH - 1
            ? "View results →"
            : "Next question →";
}

// ==========================================
// Quiz Navigation
// ==========================================

$("advance").addEventListener("click", async () => {

    if (!answered || !quizActive) return;

    $("advance").hidden = true;

    round++;

    if (round >= QUIZ_LENGTH) {

        finishQuiz();

    } else {

        await loadQuizQuestion();
    }
});

$("start").addEventListener("click", startQuiz);

// ==========================================
// Quiz Results
// ==========================================

function finishQuiz(incomplete = false) {

    clearInterval(timerInterval);

    quizActive = false;

    $("start").hidden = false;
    $("start").disabled = false;

    $("start").textContent = "Play again";

    $("next").disabled = false;

    if (!incomplete) {
        $("game").hidden = true;
    }

    const total = review.length;

    const percentage = total
        ? Math.round(score / total * 100)
        : 0;

    const results = $("results");

    results.replaceChildren();

    const title = document.createElement("h3");

    title.textContent = incomplete
        ? "Quiz ended early"
        : "Quiz completed!";

    const summary = document.createElement("p");

    summary.textContent =
        `Your score: ${score}/${total} · ${percentage}% accuracy`;

    const message = document.createElement("p");

    if (percentage === 100) {

        message.textContent =
            "Outstanding! A perfect score.";

    } else if (percentage >= 60) {

        message.textContent =
            "Great effort! Keep exploring.";

    } else {

        message.textContent =
            "Every question is a chance to learn.";
    }

    results.append(title, summary, message);

    if (review.length > 0) {

        const heading = document.createElement("h3");

        heading.textContent = "Answer review";

        results.appendChild(heading);

        const list = document.createElement("ol");

        review.forEach((item) => {

            const entry = document.createElement("li");

            const question = document.createElement(
                "strong"
            );

            question.textContent = item.question;

            const detail = document.createElement("p");

            detail.textContent =
                `Your answer: ${item.selected ?? "Not answered"} | Correct answer: ${item.answer}`;

            detail.style.color = item.correct
                ? "#38734f"
                : "#a54b40";

            entry.append(question, detail);

            list.appendChild(entry);
        });

        results.appendChild(list);
    }

    results.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });
}

// ==========================================
// Application Initialization
// ==========================================

initializeCategories();

updateDashboard();

console.log("ASKCloud initialized successfully.");
