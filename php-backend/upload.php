<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/security.php';

if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    einar_json_response(405, ['ok' => false, 'error' => 'Method not allowed.']);
}

if (empty($_FILES) && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
    einar_json_response(413, ['ok' => false, 'error' => 'Uploaded file exceeds server post_max_size limit.']);
}

if (!isset($_FILES['file']) || !is_array($_FILES['file'])) {
    einar_json_response(400, ['ok' => false, 'error' => 'Missing file upload field.']);
}

$category = isset($_POST['category']) ? trim((string) $_POST['category']) : 'general';
$allowedCategories = ['product', 'popup', 'general'];
if (!in_array($category, $allowedCategories, true)) {
    einar_json_response(400, ['ok' => false, 'error' => 'Invalid media category.']);
}

$file = $_FILES['file'];
$uploadErr = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
if ($uploadErr !== UPLOAD_ERR_OK) {
    $errMap = [
        UPLOAD_ERR_INI_SIZE => 'File exceeds PHP upload_max_filesize limit.',
        UPLOAD_ERR_FORM_SIZE => 'File exceeds form size limit.',
        UPLOAD_ERR_PARTIAL => 'File was only partially uploaded.',
        UPLOAD_ERR_NO_FILE => 'No file was uploaded.',
        UPLOAD_ERR_NO_TMP_DIR => 'Server missing temporary upload directory.',
        UPLOAD_ERR_CANT_WRITE => 'Server failed to write uploaded file to disk.',
        UPLOAD_ERR_EXTENSION => 'Upload blocked by a PHP extension.',
    ];
    einar_json_response(400, ['ok' => false, 'error' => $errMap[$uploadErr] ?? 'File upload failed.']);
}

$tmpPath = (string) ($file['tmp_name'] ?? '');
if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
    einar_json_response(400, ['ok' => false, 'error' => 'Invalid temporary upload file.']);
}

$fileSha256 = hash_file('sha256', $tmpPath);
if ($fileSha256 === false) {
    einar_json_response(500, ['ok' => false, 'error' => 'Unable to verify file checksum.']);
}

einar_verify_signed_request($fileSha256);

$sizeBytes = (int) ($file['size'] ?? filesize($tmpPath));
$maxBytes = ($category === 'general') ? EINAR_MAX_FILE_BYTES : EINAR_MAX_IMAGE_BYTES;
if ($sizeBytes <= 0 || $sizeBytes > $maxBytes) {
    $limitMb = (int) round($maxBytes / (1024 * 1024));
    einar_json_response(413, ['ok' => false, 'error' => "File size must be under {$limitMb} MB."]);
}

if (!class_exists('finfo')) {
    einar_json_response(500, ['ok' => false, 'error' => 'PHP fileinfo extension is required.']);
}

$finfo = new finfo(FILEINFO_MIME_TYPE);
$detectedMime = (string) $finfo->file($tmpPath);

$imageMimes = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp',
    'image/gif' => 'gif',
];

$generalMimes = array_merge($imageMimes, [
    'application/pdf' => 'pdf',
]);

$allowedMap = ($category === 'general') ? $generalMimes : $imageMimes;
if (!isset($allowedMap[$detectedMime])) {
    $msg = ($category === 'general')
        ? 'Only JPG, PNG, WebP, GIF images and PDF files are allowed.'
        : 'Only JPG, PNG, WebP, and GIF images are allowed.';
    einar_json_response(415, ['ok' => false, 'error' => $msg]);
}

$ext = $allowedMap[$detectedMime];

if (isset($imageMimes[$detectedMime])) {
    $imgInfo = @getimagesize($tmpPath);
    if ($imgInfo === false || (int) $imgInfo[0] <= 0 || (int) $imgInfo[1] <= 0) {
        einar_json_response(415, ['ok' => false, 'error' => 'Uploaded file is not a valid image.']);
    }
    $validImageTypes = [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP, IMAGETYPE_GIF];
    if (!in_array((int) $imgInfo[2], $validImageTypes, true)) {
        einar_json_response(415, ['ok' => false, 'error' => 'Unsupported image encoding.']);
    }
} elseif ($detectedMime === 'application/pdf') {
    $fh = @fopen($tmpPath, 'rb');
    $header = $fh ? fread($fh, 5) : '';
    if ($fh) {
        fclose($fh);
    }
    if ($header !== '%PDF-') {
        einar_json_response(415, ['ok' => false, 'error' => 'Uploaded PDF signature is invalid.']);
    }
}

einar_ensure_uploads_htaccess(EINAR_UPLOAD_DIR);

$year = gmdate('Y');
$month = gmdate('m');
$subDir = $category . '/' . $year . '/' . $month;
$targetDir = EINAR_UPLOAD_DIR . '/' . $subDir;

if (!is_dir($targetDir) && !@mkdir($targetDir, 0755, true) && !is_dir($targetDir)) {
    einar_json_response(500, ['ok' => false, 'error' => 'Failed to create upload directory on server.']);
}

try {
    $randHex = bin2hex(random_bytes(8));
} catch (Exception $e) {
    $randHex = substr(hash('sha256', uniqid('', true)), 0, 16);
}

$fileName = $category . '_' . gmdate('Ymd_His') . '_' . $randHex . '.' . $ext;
$destPath = $targetDir . '/' . $fileName;

if (!move_uploaded_file($tmpPath, $destPath)) {
    einar_json_response(500, ['ok' => false, 'error' => 'Failed to store uploaded file.']);
}

@chmod($destPath, 0644);

$relativePath = 'uploads/' . $subDir . '/' . $fileName;
$publicUrl = rtrim(EINAR_PUBLIC_BASE_URL, '/') . '/' . $relativePath;
$originalName = preg_replace('/[^a-zA-Z0-9._-]/', '_', basename((string) ($file['name'] ?? $fileName)));

einar_json_response(201, [
    'ok' => true,
    'fileName' => $fileName,
    'originalName' => $originalName ?: $fileName,
    'relativePath' => $relativePath,
    'url' => $publicUrl,
    'mimeType' => $detectedMime,
    'sizeBytes' => $sizeBytes,
    'category' => $category,
]);
