
'use strict';

/* =========================================================
   ASKCLOUD — PREMIUM KNOWLEDGE PLATFORM
   Secure Serverless Question & Answer Management System

   AWS Lambda | API Gateway | DynamoDB | AWS KMS
========================================================= */


/* =========================================================
   01. APPLICATION CONFIGURATION
========================================================= */

const CONFIG = {

    API_URL:
        'https://caxeaw0zs3.execute-api.ap-southeast-2.amazonaws.com',

    REQUEST_TIMEOUT: 35000,

    STORAGE: {
        THEME: 'askcloud-theme',
        FAVORITES: 'askcloud-favorites',
        PROGRESS: 'askcloud-progress',
        HISTORY: 'askcloud-history'
    },

    MAX_HISTORY: 50,

    PARTICLE_COUNT: 32
};


/* =========================================================
   02. DOM UTILITIES
========================================================= */

const $ = id => document.getElementById(id);

const $$ = selector =>
    document.querySelectorAll(selector);

function setText(id, value) {

    const element = $(id);

    if (element) {
        element.textContent = value;
    }

}

function setHidden(id, hidden) {

    const element = $(id);

    if (element) {
        element.hidden = hidden;
    }

}

function setDisabled(id, disabled) {

    const element = $(id);

    if (element) {
        element.disabled = disabled;
    }

}

function bind(id, event, handler) {

    const element = $(id);

    if (element) {
        element.addEventListener(event, handler);
    }

}


/* =========================================================
   03. LOCAL STORAGE UTILITIES
========================================================= */

function readStorage(key, fallback) {

    try {

        const value = localStorage.getItem(key);

        return value === null
            ? fallback
            : JSON.parse(value);

    } catch {

        return fallback;

    }

}

function writeStorage(key, value) {

    try {

        localStorage.setItem(
            key,
            JSON.stringify(value)
        );

    } catch (error) {

        console.warn(
            'Browser storage unavailable:',
            error
        );

    }

}


/* =========================================================
   04. APPLICATION STATE
========================================================= */

let questions = [];

let categories = [];

let currentQuestion = null;

let currentPage = 1;

let isLoading = false;

let hasLoaded = false;

const storedFavorites = readStorage(
    CONFIG.STORAGE.FAVORITES,
    []
);

let favorites = new Set(
    Array.isArray(storedFavorites)
        ? storedFavorites
        : []
);

const storedProgress = readStorage(
    CONFIG.STORAGE.PROGRESS,
    {}
);

let learningProgress = {

    answered:
        Math.max(
            0,
            Number(storedProgress?.answered) || 0
        ),

    correct:
        Math.max(
            0,
            Number(storedProgress?.correct) || 0
        ),

    completed:
        Math.max(
            0,
            Number(storedProgress?.completed) || 0
        )

};

learningProgress.correct = Math.min(
    learningProgress.correct,
    learningProgress.answered
);

let quizHistory = readStorage(
    CONFIG.STORAGE.HISTORY,
    []
);

if (!Array.isArray(quizHistory)) {
    quizHistory = [];
}


/* =========================================================
   05. GENERAL UTILITIES
========================================================= */

function normalize(value) {

    return String(value ?? '')
        .normalize('NFKC')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');

}

function capitalize(value) {

    const text = String(value ?? '');

    return text.charAt(0).toUpperCase()
        + text.slice(1);

}

function getDifficulty(question) {

    const level = normalize(question.difficulty);

    return ['easy', 'medium', 'hard'].includes(level)
        ? level
        : 'unknown';

}

function getCategory(question) {

    return String(
        question.category || 'Uncategorized'
    ).trim() || 'Uncategorized';

}

function getId(question) {

    return String(
        question.questionId ??
        question.id ??
        ''
    );

}

function shuffle(array) {

    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {

        const j = Math.floor(
            Math.random() * (i + 1)
        );

        [result[i], result[j]] =
            [result[j], result[i]];

    }

    return result;

}

function randomItem(array) {

    if (!array.length) {
        return null;
    }

    return array[
        Math.floor(Math.random() * array.length)
    ];

}

function matchesFilters(question, category, level) {

    const categoryMatches =
        !category ||
        getCategory(question) === category;

    const levelMatches =
        !level ||
        getDifficulty(question) === level;

    return categoryMatches && levelMatches;

}

function formatNumber(value) {

    return Number(value).toLocaleString();

}

function formatDate(value) {

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Unknown date';
    }

    return date.toLocaleString(
        undefined,
        {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }
    );

}


/* =========================================================
   06. AWS API CONNECTION
========================================================= */

async function apiRequest(path) {

    const controller = new AbortController();

    const timeout = setTimeout(
        () => controller.abort(),
        CONFIG.REQUEST_TIMEOUT
    );

    try {

        const response = await fetch(
            CONFIG.API_URL + path,
            {
                method: 'GET',

                headers: {
                    Accept: 'application/json'
                },

                signal: controller.signal
            }
        );

        let result;

        try {

            result = await response.json();

        } catch {

            throw new Error(
                'The API returned an invalid JSON response.'
            );

        }

        if (!response.ok) {

            throw new Error(
                result.message ||
                result.error ||
                `HTTP ${response.status}`
            );

        }

        if (result.status !== 'success') {

            throw new Error(
                result.message ||
                'The API request was unsuccessful.'
            );

        }

        return result.data;

    } catch (error) {

        if (error.name === 'AbortError') {

            throw new Error(
                'Cloud request timed out. Please try again.'
            );

        }

        throw error;

    } finally {

        clearTimeout(timeout);

    }

}


/* =========================================================
   07. LOAD QUESTIONS FROM DYNAMODB
========================================================= */

async function loadQuestions() {

    if (isLoading) {
        return;
    }

    isLoading = true;

    setDisabled('reload', true);

    setText(
        'connection',
        '◉ Connecting to AWS cloud…'
    );

    if (!hasLoaded) {

        setText(
            'bankCount',
            'Loading questions from DynamoDB…'
        );

        setText(
            'quizAvailable',
            'Preparing quiz categories…'
        );

        setDisabled('generate', true);

    }

    updateQuizAvailability();

    try {

        const result = await apiRequest('/questions');

        const records = Array.isArray(result)
            ? result
            : result?.items;

        if (!Array.isArray(records)) {

            throw new Error(
                'Unexpected question database format.'
            );

        }

        const uniqueQuestions = new Map();

        for (const record of records) {

            if (!record) {
                continue;
            }

            if (
                typeof record.question !== 'string' ||
                typeof record.answer !== 'string'
            ) {
                continue;
            }

            if (
                !record.question.trim() ||
                !record.answer.trim()
            ) {
                continue;
            }

            const id = getId(record);

            if (!id) {
                continue;
            }

            uniqueQuestions.set(
                id,
                {
                    ...record,

                    questionId: id,

                    question: record.question.trim(),

                    answer: record.answer.trim(),

                    category: getCategory(record),

                    difficulty: getDifficulty(record)
                }
            );

        }

        questions = [...uniqueQuestions.values()];

        categories = [
            ...new Set(
                questions.map(getCategory)
            )
        ].sort(
            (a, b) => a.localeCompare(b)
        );

        hasLoaded = true;

        setText(
            'total',
            formatNumber(questions.length)
        );

        setText(
            'categories',
            categories.length
        );

        setText(
            'connection',
            '● Live AWS cloud connected'
        );

        if ($('connection')) {

            $('connection').style.color =
                '#a6d7ba';

        }

        populateCategories();

        renderTopicChips();

        buildAnswerIndexes();

        currentPage = 1;

        renderQuestionBank();

        updateProgress();

        console.info(
            `ASKCloud loaded ${questions.length} questions.`
        );

    } catch (error) {

        console.error(
            'ASKCloud API error:',
            error
        );

        setText(
            'connection',
            hasLoaded
                ? '● Refresh failed — using loaded questions'
                : '● Cloud connection unavailable'
        );

        if ($('connection')) {

            $('connection').style.color =
                '#f1a0a6';

        }

        setText(
            'bankCount',
            hasLoaded
                ? 'Showing previously loaded questions.'
                : `Unable to load questions: ${error.message}`
        );

    } finally {

        isLoading = false;

        setDisabled('reload', false);

        setDisabled(
            'generate',
            questions.length === 0
        );

        updateQuizAvailability();

    }

}


/* =========================================================
   08. DYNAMIC CATEGORY SELECTORS
========================================================= */

function fillCategorySelector(id) {

    const select = $(id);

    if (!select) {
        return;
    }

    const previous = select.value;

    select.replaceChildren();

    select.add(
        new Option('All categories', '')
    );

    for (const category of categories) {

        select.add(
            new Option(category, category)
        );

    }

    select.value = categories.includes(previous)
        ? previous
        : '';

}

function populateCategories() {

    fillCategorySelector('category');

    fillCategorySelector('bankCategory');

    fillCategorySelector('quizCategory');

}


/* =========================================================
   09. INTERACTIVE TOPIC CHIPS
========================================================= */

function renderTopicChips() {

    const container = $('topics');

    if (!container) {
        return;
    }

    container.replaceChildren();

    const fragment =
        document.createDocumentFragment();

    for (const category of ['', ...categories]) {

        const button =
            document.createElement('button');

        button.type = 'button';

        button.textContent =
            category || 'All topics';

        button.dataset.category = category;

        button.addEventListener(
            'click',
            () => {

                $('category').value = category;

                highlightTopic();

                generateQuestion();

            }
        );

        fragment.append(button);

    }

    container.append(fragment);

    highlightTopic();

}

function highlightTopic() {

    const selected = $('category')?.value || '';

    for (const button of $$('#topics button')) {

        const active =
            button.dataset.category === selected;

        button.classList.toggle(
            'active',
            active
        );

        button.setAttribute(
            'aria-pressed',
            String(active)
        );

    }

}


/* =========================================================
   10. RANDOM QUESTION EXPLORER
========================================================= */

function getExplorerPool() {

    const category =
        $('category')?.value || '';

    const level =
        $('difficulty')?.value || '';

    return questions.filter(
        question => matchesFilters(
            question,
            category,
            level
        )
    );

}

function generateQuestion() {

    const pool = getExplorerPool();

    if (!pool.length) {

        currentQuestion = null;

        setText(
            'qmeta',
            'NO MATCHING QUESTIONS'
        );

        setText(
            'question',
            'No questions match your selected filters.'
        );

        setHidden('answer', true);

        setDisabled('reveal', true);

        setDisabled('copy', true);

        setDisabled('favorite', true);

        return;

    }

    const alternatives = pool.filter(
        question =>
            getId(question) !==
            getId(currentQuestion || {})
    );

    const question = randomItem(
        alternatives.length
            ? alternatives
            : pool
    );

    displayQuestion(question);

}

function displayQuestion(question) {

    if (!question) {
        return;
    }

    currentQuestion = question;

    setText(
        'qmeta',
        `${getCategory(question)} · ` +
        capitalize(getDifficulty(question))
    );

    setText(
        'question',
        question.question
    );

    setText(
        'answer',
        question.answer
    );

    setHidden('answer', true);

    setText(
        'reveal',
        'Reveal answer'
    );

    setDisabled('reveal', false);

    setDisabled('copy', false);

    setDisabled('favorite', false);

    updateFavoriteButton();

    const element = $('question');

    if (
        element?.animate &&
        !prefersReducedMotion()
    ) {

        element.animate(
            [
                {
                    opacity: .35,
                    transform: 'translateY(8px)'
                },
                {
                    opacity: 1,
                    transform: 'translateY(0)'
                }
            ],
            {
                duration: 350,
                easing: 'ease-out'
            }
        );

    }

}


/* =========================================================
   11. REVEAL AND HIDE ANSWER
========================================================= */

function toggleAnswer() {

    if (!currentQuestion) {
        return;
    }

    const answer = $('answer');

    answer.hidden = !answer.hidden;

    setText(
        'reveal',
        answer.hidden
            ? 'Reveal answer'
            : 'Hide answer'
    );

}


/* =========================================================
   12. COPY QUESTION AND ANSWER
========================================================= */

async function copyQuestion() {

    if (!currentQuestion) {
        return;
    }

    const text =

        `Question: ${currentQuestion.question}\n\n` +

        `Answer: ${currentQuestion.answer}\n\n` +

        `Category: ${getCategory(currentQuestion)}\n` +

        `Difficulty: ${getDifficulty(currentQuestion)}\n\n` +

        'ASKCloud — Secure Knowledge Platform';

    try {

        if (!navigator.clipboard) {

            throw new Error(
                'Clipboard API unavailable.'
            );

        }

        await navigator.clipboard.writeText(text);

        setText('copy', '✓ Copied!');

    } catch {

        const textarea =
            document.createElement('textarea');

        textarea.value = text;

        textarea.style.position = 'fixed';

        textarea.style.opacity = '0';

        document.body.append(textarea);

        textarea.select();

        let copied = false;

        try {

            copied = document.execCommand('copy');

        } catch {

            copied = false;

        }

        textarea.remove();

        setText(
            'copy',
            copied
                ? '✓ Copied!'
                : 'Copy unavailable'
        );

    }

    setTimeout(
        () => setText('copy', 'Copy Q&A'),
        1800
    );

}


/* =========================================================
   13. FAVORITE QUESTIONS
========================================================= */

function toggleFavorite(question) {

    if (!question) {
        return;
    }

    const id = getId(question);

    if (!id) {
        return;
    }

    if (favorites.has(id)) {

        favorites.delete(id);

    } else {

        favorites.add(id);

    }

    writeStorage(
        CONFIG.STORAGE.FAVORITES,
        [...favorites]
    );

    updateFavoriteButton();

    renderQuestionBank();

    updateProgress();

}

function updateFavoriteButton() {

    if (!currentQuestion) {
        return;
    }

    const saved = favorites.has(
        getId(currentQuestion)
    );

    setText(
        'favorite',
        saved
            ? '★ Saved'
            : '☆ Save'
    );

    $('favorite')?.setAttribute(
        'aria-pressed',
        String(saved)
    );

}


/* =========================================================
   14. QUESTION BANK FILTERS
========================================================= */

function getFilteredQuestions() {

    const search = normalize(
        $('search')?.value
    );

    const category =
        $('bankCategory')?.value || '';

    const level =
        $('bankDifficulty')?.value || '';

    const savedOnly =
        $('saved')?.value === 'saved';

    return questions.filter(question => {

        if (
            !matchesFilters(
                question,
                category,
                level
            )
        ) {
            return false;
        }

        if (
            savedOnly &&
            !favorites.has(getId(question))
        ) {
            return false;
        }

        if (!search) {
            return true;
        }

        const searchable = normalize(

            question.question + ' ' +

            question.answer + ' ' +

            getCategory(question) + ' ' +

            getDifficulty(question)

        );

        return searchable.includes(search);

    });

}


/* =========================================================
   15. QUESTION BANK PAGINATION
========================================================= */

function renderQuestionBank() {

    const body = $('rows');

    if (!body) {
        return;
    }

    const filtered = getFilteredQuestions();

    const pageSize = Math.max(
        1,
        Number($('size')?.value) || 20
    );

    const totalPages = Math.max(
        1,
        Math.ceil(filtered.length / pageSize)
    );

    currentPage = Math.min(
        Math.max(1, currentPage),
        totalPages
    );

    const start =
        (currentPage - 1) * pageSize;

    const end = Math.min(
        start + pageSize,
        filtered.length
    );

    const visible = filtered.slice(
        start,
        end
    );

    setText(
        'bankCount',
        `${formatNumber(filtered.length)} matching questions` +
        ` · Showing ${filtered.length ? start + 1 : 0}` +
        `–${end}`
    );

    setText(
        'page',
        `Page ${currentPage} of ${totalPages}`
    );

    setDisabled(
        'prev',
        currentPage <= 1
    );

    setDisabled(
        'next',
        currentPage >= totalPages
    );

    body.replaceChildren();

    if (!visible.length) {

        const row =
            document.createElement('tr');

        const cell =
            document.createElement('td');

        cell.colSpan = 5;

        cell.style.textAlign = 'center';

        cell.style.padding = '35px';

        cell.textContent = hasLoaded
            ? 'No questions match your current filters.'
            : 'Waiting for cloud data…';

        row.append(cell);

        body.append(row);

        return;

    }

    const fragment =
        document.createDocumentFragment();

    for (const question of visible) {

        const row =
            document.createElement('tr');

        const questionCell =
            document.createElement('td');

        questionCell.textContent =
            question.question;

        const answerCell =
            document.createElement('td');

        answerCell.textContent =
            question.answer;

        const categoryCell =
            document.createElement('td');

        categoryCell.textContent =
            getCategory(question);

        const difficultyCell =
            document.createElement('td');

        const badge =
            document.createElement('span');

        const level = getDifficulty(question);

        badge.className =
            `difficulty ${level}`;

        badge.textContent =
            capitalize(level);

        difficultyCell.append(badge);

        const favoriteCell =
            document.createElement('td');

        const button =
            document.createElement('button');

        const saved = favorites.has(
            getId(question)
        );

        button.type = 'button';

        button.textContent = saved
            ? '★'
            : '☆';

        button.title = saved
            ? 'Remove saved question'
            : 'Save question';

        button.setAttribute(
            'aria-label',
            button.title
        );

        button.setAttribute(
            'aria-pressed',
            String(saved)
        );

        button.addEventListener(
            'click',
            () => toggleFavorite(question)
        );

        favoriteCell.append(button);

        row.append(

            questionCell,

            answerCell,

            categoryCell,

            difficultyCell,

            favoriteCell

        );

        fragment.append(row);

    }

    body.append(fragment);

}


/* =========================================================
   16. QUESTION BANK EVENT HANDLERS
========================================================= */

function initializeBank() {

    let searchTimer;

    bind(
        'search',
        'input',
        () => {

            clearTimeout(searchTimer);

            searchTimer = setTimeout(
                () => {

                    currentPage = 1;

                    renderQuestionBank();

                },
                150
            );

        }
    );

    for (const id of [

        'bankCategory',

        'bankDifficulty',

        'saved',

        'size'

    ]) {

        bind(
            id,
            'change',
            () => {

                currentPage = 1;

                renderQuestionBank();

            }
        );

    }

    bind(
        'prev',
        'click',
        () => {

            currentPage--;

            renderQuestionBank();

        }
    );

    bind(
        'next',
        'click',
        () => {

            currentPage++;

            renderQuestionBank();

        }
    );

}


/* =========================================================
   17. ADVANCED QUIZ STATE
========================================================= */

let quiz = {

    active: false,

    locked: true,

    questions: [],

    index: 0,

    score: 0,

    answered: 0,

    category: '',

    difficulty: '',

    mode: 'mcq',

    seconds: 30,

    deadline: 0,

    timer: null,

    startedAt: null

};


/* =========================================================
   18. ANSWER INDEXES FOR MULTIPLE CHOICE
========================================================= */

let answersByCategory = new Map();

let answersByCategoryAndLevel = new Map();

function buildAnswerIndexes() {

    answersByCategory = new Map();

    answersByCategoryAndLevel = new Map();

    for (const question of questions) {

        const category = getCategory(question);

        const level = getDifficulty(question);

        const key = JSON.stringify(
            [category, level]
        );

        if (!answersByCategory.has(category)) {

            answersByCategory.set(
                category,
                new Set()
            );

        }

        if (
            !answersByCategoryAndLevel.has(key)
        ) {

            answersByCategoryAndLevel.set(
                key,
                new Set()
            );

        }

        answersByCategory
            .get(category)
            .add(question.answer);

        answersByCategoryAndLevel
            .get(key)
            .add(question.answer);

    }

}


/* =========================================================
   19. MULTIPLE-CHOICE OPTION GENERATOR
========================================================= */

function getAnswerOptions(question) {

    const correct = question.answer;

    const category = getCategory(question);

    const level = getDifficulty(question);

    const seen = new Set([
        normalize(correct)
    ]);

    const incorrect = [];

    function addOptions(values) {

        for (const value of values) {

            if (
                typeof value !== 'string' ||
                !value.trim()
            ) {
                continue;
            }

            const cleaned = value.trim();

            const key = normalize(cleaned);

            if (seen.has(key)) {
                continue;
            }

            seen.add(key);

            incorrect.push(cleaned);

            if (incorrect.length >= 3) {
                break;
            }

        }

    }

    // Use original dataset options when available.

    if (
        Array.isArray(
            question.incorrect_answers
        )
    ) {

        addOptions(
            shuffle(question.incorrect_answers)
        );

    }

    // Otherwise prefer answers from the same
    // category and difficulty.

    const levelKey = JSON.stringify(
        [category, level]
    );

    if (incorrect.length < 3) {

        addOptions(
            shuffle([
                ...(
                    answersByCategoryAndLevel
                        .get(levelKey) ||
                    []
                )
            ])
        );

    }

    // If necessary, use answers from the same
    // category at other difficulty levels.

    if (incorrect.length < 3) {

        addOptions(
            shuffle([
                ...(
                    answersByCategory
                        .get(category) ||
                    []
                )
            ])
        );

    }

    // Never silently use unrelated categories.

    if (incorrect.length < 3) {
        return null;
    }

    return shuffle([

        correct,

        ...incorrect.slice(0, 3)

    ]);

}


/* =========================================================
   20. CHECK MULTIPLE-CHOICE AVAILABILITY
========================================================= */

function supportsMultipleChoice(question) {

    const distinct = new Set();

    const correct = normalize(question.answer);

    if (
        Array.isArray(
            question.incorrect_answers
        )
    ) {

        for (
            const answer of question.incorrect_answers
        ) {

            if (
                typeof answer === 'string' &&
                normalize(answer) &&
                normalize(answer) !== correct
            ) {

                distinct.add(
                    normalize(answer)
                );

            }

        }

    }

    if (distinct.size >= 3) {
        return true;
    }

    const categoryAnswers =
        answersByCategory.get(
            getCategory(question)
        ) || [];

    for (const answer of categoryAnswers) {

        const value = normalize(answer);

        if (value && value !== correct) {

            distinct.add(value);

        }

        if (distinct.size >= 3) {
            return true;
        }

    }

    return false;

}


/* =========================================================
   21. INDEPENDENT QUIZ FILTERS
========================================================= */

function getQuizSettings() {

    return {

        category:
            $('quizCategory')?.value || '',

        difficulty:
            $('quizDifficulty')?.value || '',

        count:
            Number($('quizCount')?.value) || 5,

        seconds:
            Number($('quizTime')?.value ?? 30),

        mode:
            $('quizMode')?.value || 'mcq'

    };

}

function getQuizPool(settings = getQuizSettings()) {

    return questions.filter(question => {

        const matches = matchesFilters(

            question,

            settings.category,

            settings.difficulty

        );

        if (!matches) {
            return false;
        }

        if (settings.mode === 'mcq') {

            return supportsMultipleChoice(
                question
            );

        }

        return true;

    });

}


/* =========================================================
   22. LIVE QUIZ AVAILABILITY
========================================================= */

function updateQuizAvailability() {

    if (quiz.active) {

        setDisabled('start', true);

        return;

    }

    if (isLoading) {

        setText(
            'quizAvailable',
            'Loading cloud questions…'
        );

        setDisabled('start', true);

        return;

    }

    if (!hasLoaded) {

        setText(
            'quizAvailable',
            'Connect to the cloud to start a quiz.'
        );

        setDisabled('start', true);

        return;

    }

    const settings = getQuizSettings();

    const pool = getQuizPool(settings);

    const count = pool.length;

    const category =
        settings.category || 'All categories';

    const difficulty =
        settings.difficulty
            ? capitalize(settings.difficulty)
            : 'Mixed levels';

    let message =

        `${formatNumber(count)} available questions` +

        ` · ${category}` +

        ` · ${difficulty}`;

    if (count < settings.count) {

        message +=

            ' — Select fewer questions, change filters' +

            ' or try written-answer mode.';

    } else if (settings.mode === 'mcq') {

        message +=

            ' · Four answer options per question';

    }

    setText(
        'quizAvailable',
        message
    );

    setDisabled(
        'start',
        count < settings.count
    );

}


/* =========================================================
   23. START CUSTOM QUIZ
========================================================= */

function startQuiz() {

    if (quiz.active || isLoading) {
        return;
    }

    const settings = getQuizSettings();

    const pool = getQuizPool(settings);

    if (pool.length < settings.count) {

        updateQuizAvailability();

        return;

    }

    const selected = shuffle(pool)
        .slice(0, settings.count);

    const prepared = selected.map(question => ({

        ...question,

        choices:
            settings.mode === 'mcq'
                ? getAnswerOptions(question)
                : null

    }));

    if (
        settings.mode === 'mcq' &&
        prepared.some(q => !q.choices)
    ) {

        setText(
            'quizAvailable',
            'Not enough distinct answer options. ' +
            'Try written-answer mode.'
        );

        return;

    }

    stopQuizTimer();

    quiz = {

        active: true,

        locked: false,

        questions: prepared,

        index: 0,

        score: 0,

        answered: 0,

        category: settings.category,

        difficulty: settings.difficulty,

        mode: settings.mode,

        seconds: settings.seconds,

        deadline: 0,

        timer: null,

        startedAt: Date.now()

    };

    setQuizControlsDisabled(true);

    setHidden('quizArea', false);

    setHidden('quit', false);

    showQuizQuestion();

    $('quizArea')?.scrollIntoView({

        behavior: prefersReducedMotion()
            ? 'instant'
            : 'smooth',

        block: 'nearest'

    });

}


/* =========================================================
   24. LOCK QUIZ SETTINGS DURING A SESSION
========================================================= */

function setQuizControlsDisabled(disabled) {

    for (const id of [

        'quizCategory',

        'quizDifficulty',

        'quizCount',

        'quizTime',

        'quizMode',

        'start'

    ]) {

        setDisabled(id, disabled);

    }

}


/* =========================================================
   25. DISPLAY QUIZ QUESTION
========================================================= */

function showQuizQuestion() {

    stopQuizTimer();

    if (!quiz.active) {
        return;
    }

    const question =
        quiz.questions[quiz.index];

    if (!question) {

        finishQuiz();

        return;

    }

    quiz.locked = false;

    setText(

        'quizMeta',

        `Question ${quiz.index + 1} of ` +

        `${quiz.questions.length} · ` +

        `${getCategory(question)} · ` +

        capitalize(getDifficulty(question))

    );

    setText(
        'quizQuestion',
        question.question
    );

    setText('feedback', '');

    $('feedback').className = '';

    setHidden('continue', true);

    setHidden('quit', false);

    $('choices').replaceChildren();

    $('quizAnswer').value = '';

    setDisabled('quizAnswer', false);

    if (quiz.mode === 'mcq') {

        setHidden('quizForm', true);

        setHidden('choices', false);

        renderQuizChoices(question);

    } else {

        setHidden('choices', true);

        setHidden('quizForm', false);

    }

    startQuizTimer();

    if (
        $('quizQuestion')?.animate &&
        !prefersReducedMotion()
    ) {

        $('quizQuestion').animate(

            [
                {
                    opacity: .4,
                    transform: 'translateY(10px)'
                },
                {
                    opacity: 1,
                    transform: 'translateY(0)'
                }
            ],

            {
                duration: 350,
                easing: 'ease-out'
            }

        );

    }

}


/* =========================================================
   26. RENDER FOUR MULTIPLE-CHOICE OPTIONS
========================================================= */

function renderQuizChoices(question) {

    const container = $('choices');

    container.replaceChildren();

    const letters = ['A', 'B', 'C', 'D'];

    question.choices.forEach(
        (answer, index) => {

            const button =
                document.createElement('button');

            button.type = 'button';

            button.className = 'choice';

            button.dataset.answer = answer;

            const letter =
                document.createElement('span');

            letter.className = 'option-letter';

            letter.textContent = letters[index];

            const text =
                document.createElement('span');

            text.textContent = answer;

            button.append(letter, text);

            button.addEventListener(

                'click',

                () => submitQuizAnswer(
                    answer,
                    false
                )

            );

            container.append(button);

        }
    );

}


/* =========================================================
   27. CONFIGURABLE QUIZ TIMER
========================================================= */

function startQuizTimer() {

    stopQuizTimer();

    const timer = $('timer');

    const clock = $('clock');

    clock.className = '';

    if (quiz.seconds === 0) {

        quiz.deadline = 0;

        setHidden('timer', true);

        setHidden('clock', false);

        setText('clock', '∞ Untimed');

        return;

    }

    setHidden('timer', false);

    setHidden('clock', false);

    timer.max = quiz.seconds;

    timer.value = quiz.seconds;

    quiz.deadline =
        Date.now() + quiz.seconds * 1000;

    setText(
        'clock',
        `${quiz.seconds}s`
    );

    quiz.timer = setInterval(

        () => {

            if (!quiz.active || quiz.locked) {

                stopQuizTimer();

                return;

            }

            const remaining = Math.max(

                0,

                Math.ceil(
                    (quiz.deadline - Date.now()) / 1000
                )

            );

            timer.value = remaining;

            setText(
                'clock',
                `${remaining}s`
            );

            clock.classList.toggle(

                'warning',

                remaining <= 5

            );

            if (remaining <= 0) {

                submitQuizAnswer('', true);

            }

        },

        150

    );

}

function stopQuizTimer() {

    if (quiz.timer !== null) {

        clearInterval(quiz.timer);

        quiz.timer = null;

    }

}


/* =========================================================
   28. ANSWER VALIDATION
========================================================= */

function submitQuizAnswer(answer, timedOut = false) {

    if (!quiz.active || quiz.locked) {
        return;
    }

    if (

        quiz.seconds > 0 &&

        Date.now() >= quiz.deadline

    ) {

        timedOut = true;

    }

    if (

        !timedOut &&

        quiz.mode === 'typed' &&

        !normalize(answer)

    ) {

        setText(
            'feedback',
            'Please enter an answer.'
        );

        $('quizAnswer')?.focus();

        return;

    }

    quiz.locked = true;

    stopQuizTimer();

    const question =
        quiz.questions[quiz.index];

    const correct =

        !timedOut &&

        normalize(answer) ===
        normalize(question.answer);

    quiz.answered++;

    learningProgress.answered++;

    if (correct) {

        quiz.score++;

        learningProgress.correct++;

    }

    saveProgress();

    updateProgress();

    if (quiz.mode === 'mcq') {

        for (
            const button of $$('#choices button')
        ) {

            const option =
                button.dataset.answer;

            button.disabled = true;

            if (

                normalize(option) ===
                normalize(question.answer)

            ) {

                button.classList.add('correct');

            } else if (

                !timedOut &&

                normalize(option) ===
                normalize(answer)

            ) {

                button.classList.add('wrong');

            }

        }

    }

    setDisabled('quizAnswer', true);

    setHidden('quizForm', true);

    if (timedOut) {

        setText(

            'feedback',

            `Time is up! Correct answer: ${question.answer}`

        );

        $('feedback').className = 'wrong';

    } else if (correct) {

        setText(

            'feedback',

            `✓ Correct! ${question.answer}`

        );

        $('feedback').className = 'correct';

    } else {

        setText(

            'feedback',

            `Not quite. Correct answer: ${question.answer}`

        );

        $('feedback').className = 'wrong';

    }

    setHidden('continue', false);

    const isLast =

        quiz.index === quiz.questions.length - 1;

    setText(

        'continue',

        isLast
            ? 'View results →'
            : 'Next question →'

    );

}


/* =========================================================
   29. NEXT QUIZ QUESTION
========================================================= */

function nextQuizQuestion() {

    if (!quiz.active || !quiz.locked) {
        return;
    }

    quiz.index++;

    if (quiz.index >= quiz.questions.length) {

        finishQuiz();

    } else {

        showQuizQuestion();

    }

}


/* =========================================================
   30. QUIZ RESULTS
========================================================= */

function finishQuiz() {

    if (!quiz.active) {
        return;
    }

    stopQuizTimer();

    quiz.active = false;

    quiz.locked = true;

    const total = quiz.questions.length;

    const accuracy = Math.round(
        quiz.score / total * 100
    );

    learningProgress.completed++;

    const duration = Math.round(
        (Date.now() - quiz.startedAt) / 1000
    );

    const session = {

        date: new Date().toISOString(),

        category:
            quiz.category || 'All categories',

        difficulty:
            quiz.difficulty || 'mixed',

        mode: quiz.mode,

        score: quiz.score,

        total,

        accuracy,

        duration

    };

    quizHistory.unshift(session);

    quizHistory = quizHistory.slice(
        0,
        CONFIG.MAX_HISTORY
    );

    writeStorage(
        CONFIG.STORAGE.HISTORY,
        quizHistory
    );

    saveProgress();

    setText(
        'quizMeta',
        'CHALLENGE COMPLETE'
    );

    setText(

        'quizQuestion',

        `You scored ${quiz.score} / ${total}`

    );

    let message;

    if (accuracy === 100) {

        message =
            'Perfect score! Excellent work.';

    } else if (accuracy >= 80) {

        message =
            'Outstanding performance. Keep it up!';

    } else if (accuracy >= 60) {

        message =
            'Good work! Keep building your knowledge.';

    } else {

        message =
            'Every challenge is a chance to improve.';

    }

    setText(

        'feedback',

        `${message} Accuracy: ${accuracy}% · ` +

        `Time: ${duration}s. Progress saved.`

    );

    $('feedback').className =
        accuracy >= 60 ? 'correct' : '';

    $('choices').replaceChildren();

    setHidden('choices', true);

    setHidden('quizForm', true);

    setHidden('timer', true);

    setHidden('clock', true);

    setHidden('continue', true);

    setHidden('quit', true);

    setQuizControlsDisabled(false);

    updateQuizAvailability();

    updateProgress();

}


/* =========================================================
   31. END QUIZ EARLY
========================================================= */

function quitQuiz() {

    if (!quiz.active) {
        return;
    }

    const confirmed = confirm(

        'End this quiz? Your answered questions ' +

        'will remain in your progress, but this ' +

        'session will not count as completed.'

    );

    if (!confirmed) {
        return;
    }

    stopQuizTimer();

    quiz.active = false;

    quiz.locked = true;

    setHidden('quizArea', true);

    setQuizControlsDisabled(false);

    updateQuizAvailability();

    updateProgress();

}


/* =========================================================
   32. QUIZ EVENT HANDLERS
========================================================= */

function initializeQuiz() {

    for (const id of [

        'quizCategory',

        'quizDifficulty',

        'quizCount',

        'quizTime',

        'quizMode'

    ]) {

        bind(
            id,
            'change',
            updateQuizAvailability
        );

    }

    bind(
        'start',
        'click',
        startQuiz
    );

    bind(
        'continue',
        'click',
        nextQuizQuestion
    );

    bind(
        'quit',
        'click',
        quitQuiz
    );

    bind(

        'quizForm',

        'submit',

        event => {

            event.preventDefault();

            submitQuizAnswer(
                $('quizAnswer').value
            );

        }

    );

    // Keyboard shortcuts for MCQ answers.

    document.addEventListener(

        'keydown',

        event => {

            if (

                !quiz.active ||

                quiz.locked ||

                quiz.mode !== 'mcq' ||

                event.ctrlKey ||

                event.altKey ||

                event.metaKey ||

                event.repeat

            ) {
                return;
            }

            const tag =
                event.target?.tagName;

            if (

                ['INPUT', 'SELECT', 'TEXTAREA']
                    .includes(tag)

            ) {
                return;
            }

            const keys = {

                a: 0,

                b: 1,

                c: 2,

                d: 3,

                '1': 0,

                '2': 1,

                '3': 2,

                '4': 3

            };

            const index =
                keys[event.key.toLowerCase()];

            if (index === undefined) {
                return;
            }

            const button =
                $$('#choices button')[index];

            if (button && !button.disabled) {

                event.preventDefault();

                button.click();

            }

        }

    );

}


/* =========================================================
   33. LEARNING PROGRESS STORAGE
========================================================= */

function saveProgress() {

    writeStorage(

        CONFIG.STORAGE.PROGRESS,

        learningProgress

    );

}


/* =========================================================
   34. PERFORMANCE DASHBOARD
========================================================= */

function updateProgress() {

    const answered =
        learningProgress.answered;

    const correct =
        learningProgress.correct;

    const accuracy = answered

        ? Math.round(correct / answered * 100)

        : 0;

    setText(
        'answered',
        formatNumber(answered)
    );

    setText(
        'correct',
        formatNumber(correct)
    );

    setText(
        'accuracy',
        `${accuracy}%`
    );

    setText(
        'savedCount',
        formatNumber(favorites.size)
    );

    setText(
        'ringText',
        `${accuracy}%`
    );

    if ($('ring')) {

        $('ring').style.setProperty(

            '--value',

            `${accuracy}%`

        );

        $('ring').style.setProperty(

            '--progress',

            `${accuracy}%`

        );

        $('ring').setAttribute(

            'aria-label',

            `Quiz accuracy: ${accuracy} percent`

        );

    }

    renderQuizHistory();

}


/* =========================================================
   35. QUIZ HISTORY
========================================================= */

function renderQuizHistory() {

    const container = $('history');

    if (!container) {
        return;
    }

    container.replaceChildren();

    if (!quizHistory.length) {

        const message =
            document.createElement('p');

        message.textContent =

            'No completed quizzes yet. ' +

            'Start your first challenge!';

        container.append(message);

        return;

    }

    const fragment =
        document.createDocumentFragment();

    for (const session of quizHistory) {

        if (!session) {
            continue;
        }

        const item =
            document.createElement('div');

        item.className = 'history-item';

        const details =
            document.createElement('div');

        const title =
            document.createElement('strong');

        title.textContent =
            session.category || 'All categories';

        const meta =
            document.createElement('p');

        meta.textContent =

            `${capitalize(session.difficulty)} · ` +

            (
                session.mode === 'mcq'
                    ? 'Multiple choice'
                    : 'Written answer'
            );

        meta.style.margin = '4px 0';

        meta.style.fontSize = '11px';

        const date =
            document.createElement('small');

        date.textContent =
            formatDate(session.date);

        date.style.fontSize = '9px';

        details.append(title, meta, date);

        const result =
            document.createElement('strong');

        result.textContent =

            `${session.score}/${session.total}` +

            ` · ${session.accuracy}%`;

        result.style.whiteSpace = 'nowrap';

        item.append(details, result);

        fragment.append(item);

    }

    container.append(fragment);

}


/* =========================================================
   36. RESET PERFORMANCE
========================================================= */

function resetProgress() {

    if (quiz.active) {

        alert(
            'Please finish or end your current quiz first.'
        );

        return;

    }

    const confirmed = confirm(

        'Reset all quiz progress and session history? ' +

        'Your saved questions will remain.'

    );

    if (!confirmed) {
        return;
    }

    learningProgress = {

        answered: 0,

        correct: 0,

        completed: 0

    };

    quizHistory = [];

    saveProgress();

    writeStorage(

        CONFIG.STORAGE.HISTORY,

        quizHistory

    );

    updateProgress();

}


/* =========================================================
   37. DARK AND LIGHT THEME
========================================================= */

function applyTheme(dark) {

    document.body.classList.toggle(

        'darkmode',

        dark

    );

    writeStorage(

        CONFIG.STORAGE.THEME,

        dark

    );

    setText(

        'theme',

        dark ? '☀' : '◐'

    );

    $('theme')?.setAttribute(

        'aria-pressed',

        String(dark)

    );

    $('theme')?.setAttribute(

        'aria-label',

        dark
            ? 'Switch to light theme'
            : 'Switch to dark theme'

    );

}

function initializeTheme() {

    const saved = readStorage(

        CONFIG.STORAGE.THEME,

        false

    );

    applyTheme(saved === true);

    bind(

        'theme',

        'click',

        () => {

            applyTheme(

                !document.body.classList.contains(
                    'darkmode'
                )

            );

        }

    );

}


/* =========================================================
   38. ACCESSIBILITY AND MOTION PREFERENCES
========================================================= */

function prefersReducedMotion() {

    return window.matchMedia(

        '(prefers-reduced-motion: reduce)'

    ).matches;

}


/* =========================================================
   39. ANIMATED HERO PARTICLES
========================================================= */

function initializeParticles() {

    const container =
        document.querySelector('.particles');

    if (!container) {
        return;
    }

    container.replaceChildren();

    if (prefersReducedMotion()) {
        return;
    }

    const fragment =
        document.createDocumentFragment();

    const count = window.innerWidth < 650

        ? 16

        : CONFIG.PARTICLE_COUNT;

    for (let i = 0; i < count; i++) {

        const particle =
            document.createElement('span');

        particle.className = 'particle';

        const size =
            Math.random() * 2.5 + 1;

        particle.style.width =
            `${size}px`;

        particle.style.height =
            `${size}px`;

        particle.style.left =
            `${Math.random() * 100}%`;

        particle.style.top =
            `${Math.random() * 100}%`;

        particle.style.opacity =
            String(Math.random() * .7 + .2);

        particle.style.animationDuration =
            `${4 + Math.random() * 7}s`;

        particle.style.animationDelay =
            `${-Math.random() * 8}s`;

        fragment.append(particle);

    }

    container.append(fragment);

}


/* =========================================================
   40. INTERACTIVE CLOUD PARALLAX
========================================================= */

function initializeCloudParallax() {

    const visual =
        document.querySelector('.visual');

    if (

        !visual ||

        prefersReducedMotion() ||

        !window.matchMedia(
            '(pointer: fine)'
        ).matches

    ) {
        return;
    }

    let frame = 0;

    visual.style.transition =
        'transform 180ms ease-out';

    visual.addEventListener(

        'pointermove',

        event => {

            cancelAnimationFrame(frame);

            frame = requestAnimationFrame(
                () => {

                    const rect =
                        visual.getBoundingClientRect();

                    const x =

                        (
                            event.clientX -
                            rect.left
                        ) / rect.width - .5;

                    const y =

                        (
                            event.clientY -
                            rect.top
                        ) / rect.height - .5;

                    visual.style.transform =

                        `perspective(1000px) ` +

                        `rotateY(${x * 7}deg) ` +

                        `rotateX(${-y * 7}deg)`;

                }
            );

        }

    );

    visual.addEventListener(

        'pointerleave',

        () => {

            cancelAnimationFrame(frame);

            visual.style.transform =
                'none';

        }

    );

}


/* =========================================================
   41. SCROLL PROGRESS INDICATOR
========================================================= */

function initializeScrollProgress() {

    const line = $('scrollLine');

    if (!line) {
        return;
    }

    let scheduled = false;

    function update() {

        const height =

            document.documentElement.scrollHeight -

            window.innerHeight;

        const progress = height > 0

            ? window.scrollY / height * 100

            : 0;

        line.style.width =

            `${Math.min(100, Math.max(0, progress))}%`;

        scheduled = false;

    }

    function schedule() {

        if (!scheduled) {

            scheduled = true;

            requestAnimationFrame(update);

        }

    }

    window.addEventListener(

        'scroll',

        schedule,

        { passive: true }

    );

    window.addEventListener(

        'resize',

        schedule

    );

    update();

}


/* =========================================================
   42. ACTIVE NAVIGATION HIGHLIGHT
========================================================= */

function initializeNavigation() {

    const links = [
        ...$$('nav a[href^="#"]')
    ];

    const sections = [
        ...$$('main section[id]')
    ];

    let scheduled = false;

    function updateNavigation() {

        const offset =

            (
                document.querySelector('header')
                    ?.offsetHeight || 80
            ) + 80;

        let active = sections[0]?.id;

        for (const section of sections) {

            if (

                section.getBoundingClientRect().top
                    <= offset

            ) {

                active = section.id;

            }

        }

        if (

            window.innerHeight + window.scrollY >=

            document.documentElement.scrollHeight - 5

        ) {

            active =
                sections[sections.length - 1]?.id;

        }

        for (const link of links) {

            const selected =

                link.getAttribute('href') ===
                `#${active}`;

            link.classList.toggle(

                'active',

                selected

            );

            if (selected) {

                link.setAttribute(
                    'aria-current',
                    'location'
                );

            } else {

                link.removeAttribute(
                    'aria-current'
                );

            }

        }

        scheduled = false;

    }

    window.addEventListener(

        'scroll',

        () => {

            if (!scheduled) {

                scheduled = true;

                requestAnimationFrame(
                    updateNavigation
                );

            }

        },

        { passive: true }

    );

    updateNavigation();

}


/* =========================================================
   43. SAFE SCROLL ENTRANCE ANIMATIONS
========================================================= */

function initializeScrollAnimations() {

    if (

        prefersReducedMotion() ||

        !('IntersectionObserver' in window)

    ) {
        return;
    }

    const targets = $$(
        'section:not(.hero):not(#bank) > h2, ' +
        '.cards article, ' +
        '.analytics, ' +
        '#explore .panel, ' +
        '#quiz .panel, ' +
        '#architecture .panel'
    );

    const observer = new IntersectionObserver(

        entries => {

            for (const entry of entries) {

                if (!entry.isIntersecting) {
                    continue;
                }

                entry.target.classList.add(
                    'in-view'
                );

                observer.unobserve(
                    entry.target
                );

            }

        },

        {
            threshold: 0.05
        }

    );

    for (const target of targets) {

        target.classList.add('reveal');

        observer.observe(target);

    }

}


/* =========================================================
   44. API ENDPOINT DOCUMENTATION
========================================================= */

function renderApiRoutes() {

    const routes = [

        {
            method: 'GET',
            path: '/questions',
            description: 'List questions'
        },

        {
            method: 'GET',
            path: '/questions?category=AI',
            description: 'Filter by category'
        },

        {
            method: 'GET',
            path: '/questions/random',
            description: 'Random question'
        },

        {
            method: 'GET',
            path: '/questions/{id}',
            description: 'Retrieve by ID'
        },

        {
            method: 'POST',
            path: '/questions',
            description: 'Create · IAM protected'
        },

        {
            method: 'PUT',
            path: '/questions/{id}',
            description: 'Update · IAM protected'
        },

        {
            method: 'DELETE',
            path: '/questions/{id}',
            description: 'Delete · IAM protected'
        }

    ];

    const container = $('routes');

    if (!container) {
        return;
    }

    container.replaceChildren();

    for (const route of routes) {

        const row =
            document.createElement('div');

        row.className = 'route';

        const method =
            document.createElement('span');

        method.className =

            `method ${route.method.toLowerCase()}`;

        method.textContent = route.method;

        const path =
            document.createElement('span');

        path.textContent = route.path;

        const description =
            document.createElement('span');

        description.textContent =
            route.description;

        row.append(

            method,

            path,

            description

        );

        container.append(row);

    }

}


/* =========================================================
   45. LIVE AWS API TEST
========================================================= */

async function testRandomEndpoint() {

    setDisabled('testApi', true);

    setText(

        'apiResult',

        'ASKCloud API Terminal\n' +

        '--------------------------------\n' +

        'GET /questions/random\n\n' +

        'Connecting to AWS…'

    );

    const started = performance.now();

    try {

        const result = await apiRequest(
            '/questions/random'
        );

        const elapsed = Math.round(
            performance.now() - started
        );

        setText(

            'apiResult',

            'ASKCloud API Terminal\n' +

            '--------------------------------\n' +

            'HTTP request successful\n' +

            `Response time: ${elapsed} ms\n` +

            'Region: ap-southeast-2\n\n' +

            JSON.stringify(

                {
                    status: 'success',
                    data: result
                },

                null,

                2

            )

        );

    } catch (error) {

        setText(

            'apiResult',

            'ASKCloud API Terminal\n' +

            '--------------------------------\n' +

            'Request failed\n\n' +

            error.message

        );

    } finally {

        setDisabled('testApi', false);

    }

}


/* =========================================================
   46. EXPLORER EVENT HANDLERS
========================================================= */

function initializeExplorer() {

    bind(

        'generate',

        'click',

        generateQuestion

    );

    bind(

        'reveal',

        'click',

        toggleAnswer

    );

    bind(

        'copy',

        'click',

        copyQuestion

    );

    bind(

        'favorite',

        'click',

        () => toggleFavorite(currentQuestion)

    );

    bind(

        'category',

        'change',

        highlightTopic

    );

    bind(

        'reload',

        'click',

        loadQuestions

    );

}


/* =========================================================
   47. APPLICATION INITIALIZATION
========================================================= */

function initializeASKCloud() {

    console.info(

        '%cASKCloud',

        'font-size:28px;font-weight:bold;color:#929bad'

    );

    console.info(

        'Secure Serverless Knowledge Platform'

    );

    initializeTheme();

    initializeParticles();

    initializeCloudParallax();

    initializeScrollProgress();

    initializeNavigation();

    initializeScrollAnimations();

    initializeExplorer();

    initializeBank();

    initializeQuiz();

    renderApiRoutes();

    updateProgress();

    renderQuestionBank();

    updateQuizAvailability();

    bind(

        'reset',

        'click',

        resetProgress

    );

    bind(

        'testApi',

        'click',

        testRandomEndpoint

    );

    loadQuestions();

}


/* =========================================================
   48. START APPLICATION WHEN DOM IS READY
========================================================= */

if (document.readyState === 'loading') {

    document.addEventListener(

        'DOMContentLoaded',

        initializeASKCloud,

        { once: true }

    );

} else {

    initializeASKCloud();

}


/* =========================================================
   END OF ASKCLOUD ADVANCED JAVASCRIPT
========================================================= */
