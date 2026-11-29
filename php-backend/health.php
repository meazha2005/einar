<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/security.php';

einar_ensure_uploads_htaccess(EINAR_UPLOAD_DIR);

einar_json_response(200, [
    'ok' => true,
    'service' => 'einar-php-storage',
    'uploadsDirReady' => is_dir(EINAR_UPLOAD_DIR) && is_writable(EINAR_UPLOAD_DIR),
    'fileinfoEnabled' => class_exists('finfo'),
    'maxImageBytes' => EINAR_MAX_IMAGE_BYTES,
    'maxFileBytes' => EINAR_MAX_FILE_BYTES,
]);
