<?php
declare(strict_types=1);

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'security.php') {
    http_response_code(403);
    exit;
}

function einar_json_response(int $status, array $payload): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function einar_get_header(string $name): string
{
    $serverKey = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    if (!empty($_SERVER[$serverKey])) {
        return trim((string) $_SERVER[$serverKey]);
    }
    $redirectKey = 'REDIRECT_' . $serverKey;
    if (!empty($_SERVER[$redirectKey])) {
        return trim((string) $_SERVER[$redirectKey]);
    }
    if (function_exists('getallheaders')) {
        $headers = getallheaders();
        if (is_array($headers)) {
            $needle = strtolower($name);
            foreach ($headers as $k => $v) {
                if (strtolower((string) $k) === $needle) {
                    return trim((string) $v);
                }
            }
        }
    }
    return '';
}

function einar_verify_signed_request(string $payloadDigestSha256): void
{
    if (!defined('EINAR_UPLOAD_SECRET') || strlen(EINAR_UPLOAD_SECRET) < 32) {
        einar_json_response(500, ['ok' => false, 'error' => 'Storage secret is not configured.']);
    }

    $timestamp = einar_get_header('X-Einar-Timestamp');
    $signature = strtolower(einar_get_header('X-Einar-Signature'));
    $authHeader = einar_get_header('Authorization');

    if ($timestamp === '' || !ctype_digit($timestamp)) {
        einar_json_response(401, ['ok' => false, 'error' => 'Missing or invalid timestamp.']);
    }

    if (abs(time() - (int) $timestamp) > EINAR_SIGNATURE_TTL) {
        einar_json_response(401, ['ok' => false, 'error' => 'Signed upload request expired.']);
    }

    if ($authHeader !== '') {
        $expectedAuth = 'Bearer ' . EINAR_UPLOAD_SECRET;
        if (!hash_equals($expectedAuth, $authHeader)) {
            einar_json_response(401, ['ok' => false, 'error' => 'Invalid bearer token.']);
        }
    }

    if ($signature === '') {
        einar_json_response(401, ['ok' => false, 'error' => 'Missing request signature.']);
    }

    $expectedSig = hash_hmac('sha256', $timestamp . '.' . strtolower($payloadDigestSha256), EINAR_UPLOAD_SECRET);
    if (!hash_equals($expectedSig, $signature)) {
        einar_json_response(401, ['ok' => false, 'error' => 'Invalid request signature.']);
    }
}

function einar_ensure_uploads_htaccess(string $uploadRoot): void
{
    if (!is_dir($uploadRoot)) {
        @mkdir($uploadRoot, 0755, true);
    }
    $htaccessPath = $uploadRoot . '/.htaccess';
    if (!is_file($htaccessPath)) {
        $rules = "Options -Indexes -ExecCGI\n"
            . "<IfModule mod_php.c>\n  php_flag engine off\n</IfModule>\n"
            . "RemoveHandler .php .phtml .php3 .php4 .php5 .php7 .php8 .phps .phar .cgi .pl .py\n"
            . "<FilesMatch \"\\.(php|phtml|php3|php4|php5|php7|php8|phps|phar|cgi|pl|py|sh|html|htm|xhtml|svg|js|mjs|exe|bat|cmd)$\">\n"
            . "  <IfModule mod_authz_core.c>\n    Require all denied\n  </IfModule>\n"
            . "  <IfModule !mod_authz_core.c>\n    Order allow,deny\n    Deny from all\n  </IfModule>\n"
            . "</FilesMatch>\n";
        @file_put_contents($htaccessPath, $rules);
    }
}
