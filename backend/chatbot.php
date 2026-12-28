<?php
header('Content-Type: application/json');
session_start();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Only POST requests are allowed.']);
    exit;
}

// Read incoming JSON
$inputData = file_get_contents('php://input');
$data = json_decode($inputData, true);
$userMessage = trim($data['message'] ?? '');

if (empty($userMessage)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Message is required']);
    exit;
}

// Allow user to reset conversation by sending '/reset'
if ($userMessage === '/reset') {
    unset($_SESSION['chat_history']);
    echo json_encode(['success' => true, 'message' => 'Conversation reset.']);
    exit;
}

// Load OpenAI or Hugging Face API key from environment or local file.
$openaiKey = getenv('OPENAI_API_KEY') ?: @trim(@file_get_contents(__DIR__ . '/openai_key.txt'));
$hfKey = getenv('HUGGINGFACE_API_KEY') ?: @trim(@file_get_contents(__DIR__ . '/huggingface_key.txt'));

if (empty($openaiKey) && empty($hfKey)) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'No AI API key configured. For a free option, create a Hugging Face account and set HUGGINGFACE_API_KEY or backend/huggingface_key.txt.']);
    exit;
}

// Initialize conversation history with a helpful system prompt
if (!isset($_SESSION['chat_history']) || !is_array($_SESSION['chat_history'])) {
    $_SESSION['chat_history'] = [
        ['role' => 'system', 'content' => "You are Rhizmon's helpful AI assistant. Answer concisely, focus on Rhizmon's portfolio, skills, projects, and contact information when relevant. Be friendly and professional."]
    ];
}

// Append user's message
$_SESSION['chat_history'][] = ['role' => 'user', 'content' => $userMessage];

// Common cURL helper
function sendCurlRequest(string $url, array $headers, array $payload): array {
    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));

    $response = curl_exec($ch);
    $curlErr = curl_error($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    return [
        'response' => $response,
        'error' => $curlErr,
        'status' => $httpCode,
    ];
}

$assistantText = '';
if (!empty($openaiKey)) {
    // OpenAI Chat Completions
    $payload = [
        'model' => 'gpt-3.5-turbo',
        'messages' => $_SESSION['chat_history'],
        'temperature' => 0.7,
        'max_tokens' => 512,
    ];

    $result = sendCurlRequest('https://api.openai.com/v1/chat/completions', [
        'Content-Type: application/json',
        'Authorization: Bearer ' . $openaiKey,
    ], $payload);

    if ($result['error']) {
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'cURL error: ' . $result['error']]);
        exit;
    }

    $decoded = json_decode($result['response'], true);
    if ($result['status'] !== 200 || !isset($decoded['choices'][0]['message']['content'])) {
        http_response_code(500);
        $errMsg = $decoded['error']['message'] ?? 'OpenAI API error';
        echo json_encode(['success' => false, 'error' => $errMsg, 'raw' => $decoded]);
        exit;
    }

    $assistantText = trim($decoded['choices'][0]['message']['content']);
} else {
    // Hugging Face free-tier fallback
    $prompt = "You are Rhizmon's helpful AI assistant. Answer concisely, focus on Rhizmon's portfolio, skills, projects, and contact information when relevant. Be friendly and professional.\n\n";
    foreach ($_SESSION['chat_history'] as $message) {
        if ($message['role'] === 'system') {
            continue;
        }
        $prefix = $message['role'] === 'user' ? 'User: ' : 'Assistant: ';
        $prompt .= $prefix . $message['content'] . "\n";
    }
    $prompt .= 'Assistant: ';

    $payload = [
        'inputs' => $prompt,
        'parameters' => [
            'temperature' => 0.7,
            'max_new_tokens' => 256,
            'return_full_text' => false,
        ],
    ];

    $result = sendCurlRequest('https://api-inference.huggingface.co/models/google/flan-t5-large', [
        'Content-Type: application/json',
        'Authorization: Bearer ' . $hfKey,
    ], $payload);

    if ($result['error']) {
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'cURL error: ' . $result['error']]);
        exit;
    }

    $decoded = json_decode($result['response'], true);
    if ($result['status'] !== 200 || empty($decoded)) {
        http_response_code(500);
        $errMsg = $decoded['error'] ?? 'Hugging Face API error';
        echo json_encode(['success' => false, 'error' => $errMsg, 'raw' => $decoded]);
        exit;
    }

    if (isset($decoded['generated_text'])) {
        $assistantText = trim($decoded['generated_text']);
    } elseif (isset($decoded[0]['generated_text'])) {
        $assistantText = trim($decoded[0]['generated_text']);
    } else {
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Unexpected Hugging Face response format.', 'raw' => $decoded]);
        exit;
    }
}

// Save assistant reply to session history
$_SESSION['chat_history'][] = ['role' => 'assistant', 'content' => $assistantText];

http_response_code(200);
echo json_encode(['success' => true, 'message' => $assistantText]);
?>
