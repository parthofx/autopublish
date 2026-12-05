<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/app/bootstrap.php';

use App\Controllers\AuthController;
use App\Helpers\Response;

$action = strtolower(trim((string) ($_GET['action'] ?? 'status')));
$controller = new AuthController();

switch ($action) {
    case 'status':
        Response::requireMethod('GET');
        $controller->status();
        break;

    case 'setup':
        Response::requireMethod('POST');
        $controller->setupInitialAdmin();
        break;

    case 'login':
        Response::requireMethod('POST');
        $controller->login();
        break;

    case 'logout':
        Response::requireMethod('POST');
        $controller->logout();
        break;

    default:
        Response::error('Unknown authentication action.', 404);
}
