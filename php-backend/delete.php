<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/security.php';

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? '');
if ($method !== 'POST' && $method !== 'DELETE') {
    einar_json_response(405, ['ok' => false, 'error' => 'Method not allowed.']);
}

$rawBody = (string) file_get_contents('php://input');
$digest = hash('sha256', $rawBody);
einar_verify_signed_request($digest);

$payload = json_decode($rawBody, true);
if (!is_array($payload) || empty($payload['relativePath']) || !is_string($payload['relativePath'])) {
    einar_json_response(400, ['ok' => false, 'error' => 'Missing relativePath.']);
}

$relativePath = ltrim(str_replace('\\', '/', trim($payload['relativePath'])), '/');
if (substr($relativePath, 0, 8) !== 'uploads/' || strpos($relativePath, '..') !== false) {
    einar_json_response(400, ['ok' => false, 'error' => 'Invalid relative path.']);
}

if (basename($relativePath) === '.htaccess') {
    einar_json_response(403, ['ok' => false, 'error' => 'Protected file cannot be deleted.']);
}

$baseReal = realpath(EINAR_UPLOAD_DIR);
$targetReal = realpath(__DIR__ . '/' . $relativePath);

if ($baseReal === false || $targetReal === false) {
    einar_json_response(200, ['ok' => true, 'deleted' => false, 'message' => 'File already absent.']);
}

$basePrefix = rtrim($baseReal, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
if (substr($targetReal, 0, strlen($basePrefix)) !== $basePrefix || !is_file($targetReal)) {
    einar_json_response(403, ['ok' => false, 'error' => 'Path outside uploads root.']);
}

if (!@unlink($targetReal)) {
    einar_json_response(500, ['ok' => false, 'error' => 'Could not remove file from disk.']);
}

einar_json_response(200, ['ok' => true, 'deleted' => true]);
