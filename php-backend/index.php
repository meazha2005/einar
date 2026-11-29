<?php
declare(strict_types=1);

require_once __DIR__ . '/security.php';
einar_json_response(403, ['ok' => false, 'error' => 'Direct directory access is disabled.']);
