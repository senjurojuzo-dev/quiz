<?php
declare(strict_types=1);

$isHttps = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $isHttps,
    'httponly' => true,
    'samesite' => 'Strict',
]);
session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function readBody(): array
{
    $body = json_decode(file_get_contents('php://input'), true);
    return is_array($body) ? $body : [];
}

try {
    $dbHost = getenv('TIDB_HOST') ?: '127.0.0.1';
    $dbPort = getenv('TIDB_PORT') ?: '3306';
    $dbName = getenv('TIDB_DATABASE') ?: 'quizgame';
    $dbUser = getenv('TIDB_USERNAME') ?: 'root';
    $dbPassword = getenv('TIDB_PASSWORD') ?: '';
    $dbOptions = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ];
    $sslCa = getenv('TIDB_SSL_CA');
    if ($sslCa) {
        $dbOptions[PDO::MYSQL_ATTR_SSL_CA] = $sslCa;
        $dbOptions[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
    }
    $db = new PDO(
        "mysql:host={$dbHost};port={$dbPort};dbname={$dbName};charset=utf8mb4",
        $dbUser,
        $dbPassword,
        $dbOptions
    );
} catch (Throwable $error) {
    respond(503, ['ok' => false, 'message' => 'Hindi ma-connect ang database. Suriin ang database settings at tiyaking na-import ang database/schema.sql.']);
}

$body = readBody();
$action = (string)($_GET['action'] ?? $body['action'] ?? '');

if ($action === 'login' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $username = trim((string)($body['username'] ?? ''));
    $password = (string)($body['password'] ?? '');
    $query = $db->prepare('SELECT id, username, password_hash FROM admin_accounts WHERE username = ? LIMIT 1');
    $query->execute([$username]);
    $admin = $query->fetch();
    if (!$admin || !password_verify($password, $admin['password_hash'])) {
        respond(401, ['ok' => false, 'message' => 'Mali ang username o password.']);
    }
    session_regenerate_id(true);
    $_SESSION['admin_id'] = (int)$admin['id'];
    $_SESSION['admin_username'] = $admin['username'];
    respond(200, ['ok' => true, 'username' => $admin['username']]);
}

if ($action === 'logout' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $cookie = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $cookie['path'], $cookie['domain'] ?? '', $cookie['secure'], $cookie['httponly']);
    }
    session_destroy();
    respond(200, ['ok' => true]);
}

if ($action === 'session' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    respond(200, ['ok' => true, 'authenticated' => isset($_SESSION['admin_id']), 'username' => $_SESSION['admin_username'] ?? null]);
}

$settingsQuery = $db->query('SELECT player_count, player_names_json, categories_json FROM game_settings WHERE id = 1');
$settings = $settingsQuery->fetch();
if (!$settings) respond(503, ['ok' => false, 'message' => 'Walang game settings. I-import ulit ang database/schema.sql.']);

if ($action === 'game-settings' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $gameCategories = json_decode($settings['categories_json'], true) ?: [];
    respond(200, [
        'ok' => true,
        'playerCount' => (int)$settings['player_count'],
        'playerNames' => json_decode($settings['player_names_json'], true) ?: [],
        'categories' => $gameCategories,
        'customQuestions' => is_array($gameCategories['customQuestions'] ?? null) ? $gameCategories['customQuestions'] : [],
    ]);
}

if (!isset($_SESSION['admin_id'])) respond(401, ['ok' => false, 'message' => 'Mag-login muna bilang admin.']);

if ($action === 'settings' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $savedCategories = json_decode($settings['categories_json'], true) ?: [];
    respond(200, [
        'ok' => true,
        'playerCount' => (int)$settings['player_count'],
        'playerNames' => json_decode($settings['player_names_json'], true) ?: [],
        'categories' => $savedCategories,
        'customQuestions' => is_array($savedCategories['customQuestions'] ?? null) ? $savedCategories['customQuestions'] : [],
    ]);
}

if ($action === 'save-settings' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $count = filter_var($body['playerCount'] ?? null, FILTER_VALIDATE_INT);
    $names = $body['playerNames'] ?? null;
    $categories = $body['categories'] ?? null;
    if ($count === false || $count < 2 || $count > 32 || !is_array($names) || count($names) !== $count || !is_array($categories)) {
        respond(422, ['ok' => false, 'message' => 'Pumili ng 2 hanggang 32 players at ilagay ang pangalan ng bawat isa.']);
    }
    $cleanNames = array_map(static fn($name) => trim((string)$name), array_values($names));
    $normalizedNames = array_map(static fn($name) => mb_strtolower($name, 'UTF-8'), $cleanNames);
    if (in_array('', $cleanNames, true) || count(array_unique($normalizedNames)) !== $count || array_filter($cleanNames, static fn($name) => mb_strlen($name, 'UTF-8') > 80)) {
        respond(422, ['ok' => false, 'message' => 'Dapat unique at hindi lalampas sa 80 characters ang bawat player name.']);
    }
    $cleanCategories = [];
    foreach (range(1, 5) as $stage) {
        $stageCategories = $categories[(string)$stage] ?? $categories[$stage] ?? [];
        if (!is_array($stageCategories) || !$stageCategories) {
            respond(422, ['ok' => false, 'message' => "Pumili ng kahit isang category para sa level {$stage}."]);
        }
        $cleanCategories[(string)$stage] = array_values(array_unique(array_filter(array_map(
            static fn($category) => trim((string)$category),
            $stageCategories
        ), static fn($category) => $category !== '')));
    }
    $cleanCategories['customQuestions'] = [];
    $submittedQuestions = $categories['customQuestions'] ?? [];
    if (is_array($submittedQuestions)) {
        foreach ($submittedQuestions as $question) {
            if (!is_array($question)) continue;
            $stage = filter_var($question['stage'] ?? null, FILTER_VALIDATE_INT);
            $text = trim((string)($question['text'] ?? ''));
            $answer = trim((string)($question['answer'] ?? ''));
            $category = trim((string)($question['category'] ?? ''));
            if ($stage === false || $stage < 1 || $stage > 5 || $text === '' || $answer === '' || $category === '') continue;
            $answerType = ($question['answerType'] ?? '') === 'multiple-choice' ? 'multiple-choice' : 'verbal';
            $choices = [];
            if ($answerType === 'multiple-choice' && is_array($question['choices'] ?? null)) {
                $choices = array_values(array_unique(array_filter(array_map(
                    static fn($choice) => trim((string)$choice),
                    $question['choices']
                ), static fn($choice) => $choice !== '')));
            }
            $answerIsChoice = count(array_filter(
                $choices,
                static fn($choice) => mb_strtolower($choice, 'UTF-8') === mb_strtolower($answer, 'UTF-8')
            )) > 0;
            if ($answerType === 'multiple-choice' && (count($choices) !== 4 || !$answerIsChoice)) continue;
            $cleanCategories['customQuestions'][] = [
                'id' => trim((string)($question['id'] ?? 'custom-' . uniqid())),
                'stage' => $stage,
                'category' => $category,
                'text' => $text,
                'answer' => $answer,
                'answerType' => $answerType,
                'choices' => $choices,
            ];
        }
    }
    $save = $db->prepare('UPDATE game_settings SET player_count = ?, player_names_json = ?, categories_json = ? WHERE id = 1');
    $save->execute([$count, json_encode($cleanNames, JSON_UNESCAPED_UNICODE), json_encode($cleanCategories, JSON_UNESCAPED_UNICODE)]);
    respond(200, [
        'ok' => true,
        'playerCount' => $count,
        'playerNames' => $cleanNames,
        'categories' => $cleanCategories,
        'customQuestions' => $cleanCategories['customQuestions'],
    ]);
}

if ($action === 'change-password' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $current = (string)($body['currentPassword'] ?? '');
    $next = (string)($body['newPassword'] ?? '');
    if (mb_strlen($next, 'UTF-8') < 8) respond(422, ['ok' => false, 'message' => 'Gumamit ng hindi bababa sa 8 characters na password.']);
    $query = $db->prepare('SELECT password_hash FROM admin_accounts WHERE id = ?');
    $query->execute([$_SESSION['admin_id']]);
    $account = $query->fetch();
    if (!$account || !password_verify($current, $account['password_hash'])) {
        respond(401, ['ok' => false, 'message' => 'Mali ang kasalukuyang password.']);
    }
    $update = $db->prepare('UPDATE admin_accounts SET password_hash = ? WHERE id = ?');
    $update->execute([password_hash($next, PASSWORD_DEFAULT), $_SESSION['admin_id']]);
    respond(200, ['ok' => true, 'message' => 'Na-update na ang admin password.']);
}

respond(404, ['ok' => false, 'message' => 'Hindi kilala ang API action.']);
