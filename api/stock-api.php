<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

// Konfigurasi dapat diberikan melalui environment variables atau api/config.php.
$configFile = __DIR__ . '/config.php';
$localConfig = is_file($configFile) ? require $configFile : [];
if (!is_array($localConfig)) {
    $localConfig = [];
}

session_set_cookie_params([
    'httponly' => true,
    'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
    'samesite' => 'Lax',
    'path' => '/',
]);
session_start();

final class ApiException extends RuntimeException
{
    public int $status;

    public function __construct(string $message, int $status)
    {
        parent::__construct($message);
        $this->status = $status;
    }
}

function respond(int $status, array $data): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function envValue(string $key, ?string $default = null): ?string
{
    global $localConfig;
    $value = getenv($key);
    if ($value !== false && $value !== '') {
        return $value;
    }
    $configured = $localConfig[$key] ?? null;
    return $configured === null || $configured === '' ? $default : (string) $configured;
}

function database(): PDO
{
    $host = envValue('MYSQL_HOST', '127.0.0.1');
    $port = envValue('MYSQL_PORT', '3306');
    $name = envValue('MYSQL_DATABASE');
    $user = envValue('MYSQL_USER');
    $password = envValue('MYSQL_PASSWORD', '');

    if ($name === null || $name === '' || $user === null || $user === '') {
        throw new RuntimeException('MYSQL_DATABASE dan MYSQL_USER wajib dikonfigurasi.');
    }
    if ($host === null || $host === '' || $port === null || !ctype_digit($port)) {
        throw new RuntimeException('Konfigurasi host atau port MySQL tidak valid.');
    }

    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name);
    return new PDO($dsn, $user, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
}
function readRequestBody(): array
{
    $rawBody = file_get_contents('php://input');
    if ($rawBody === false || strlen($rawBody) > 8192) {
        throw new ApiException('Data permintaan tidak valid atau terlalu besar.', 400);
    }

    try {
        $data = json_decode($rawBody, true, 16, JSON_THROW_ON_ERROR);
    } catch (JsonException $error) {
        throw new ApiException('Format JSON tidak valid.', 400);
    }

    if (!is_array($data)) {
        throw new ApiException('Data permintaan harus berupa objek JSON.', 400);
    }

    return $data;
}

function validateStockInput(array $input): array
{
    $gameIndex = $input['gameIndex'] ?? null;
    $name = $input['name'] ?? null;
    $price = $input['price'] ?? null;
    $quantity = $input['quantity'] ?? null;

    if (!is_int($gameIndex) || $gameIndex < 0 || $gameIndex > 3) {
        throw new ApiException('Game yang dipilih tidak valid.', 400);
    }
    if (!is_string($name)) {
        throw new ApiException('Nama paket wajib diisi.', 400);
    }
    $name = trim($name);
    if (!preg_match('/^.{1,60}$/us', $name)) {
        throw new ApiException('Nama paket harus berisi 1 sampai 60 karakter.', 400);
    }
    if (!is_int($price) || $price < 1 || $price > 9007199254740991) {
        throw new ApiException('Harga harus berupa bilangan bulat positif.', 400);
    }
    if (!is_int($quantity) || $quantity < 0 || $quantity > 9007199254740991) {
        throw new ApiException('Stok harus berupa bilangan bulat minimal 0.', 400);
    }

    return [
        'gameIndex' => $gameIndex,
        'name' => $name,
        'price' => $price,
        'quantity' => $quantity,
    ];
}

function validateId($id): string
{
    if (!is_string($id) || !preg_match('/^[a-zA-Z0-9_-]{1,80}$/', $id)) {
        throw new ApiException('ID stok tidak valid.', 400);
    }
    return $id;
}

function fetchStock(PDO $pdo): array
{
    $rows = $pdo->query(
        'SELECT id, game_index, package_name, price, quantity
         FROM stock_items
         ORDER BY game_index, package_name, id'
    )->fetchAll();

    return array_map(static function (array $row): array {
        return [
            'id' => (string) $row['id'],
            'gameIndex' => (int) $row['game_index'],
            'name' => (string) $row['package_name'],
            'price' => (int) $row['price'],
            'quantity' => (int) $row['quantity'],
        ];
    }, $rows);
}

function stockExists(PDO $pdo, string $id): bool
{
    $statement = $pdo->prepare('SELECT 1 FROM stock_items WHERE id = :id');
    $statement->execute(['id' => $id]);
    return $statement->fetchColumn() !== false;
}

function isDuplicateName(PDOException $error): bool
{
    return isset($error->errorInfo[1]) && (int) $error->errorInfo[1] === 1062;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if (!in_array($method, ['GET', 'POST', 'PUT', 'DELETE'], true)) {
    header('Allow: GET, POST, PUT, DELETE');
    respond(405, ['error' => 'Metode permintaan tidak didukung.']);
}

try {
    $body = null;
    if ($method === 'POST') {
        $body = readRequestBody();
        if (($body['action'] ?? null) === 'admin-login') {
            $username = trim((string) ($body['username'] ?? ''));
            $password = (string) ($body['password'] ?? '');
            $expectedUsername = envValue('ADMIN_USERNAME', 'admin');
            $expectedPassword = envValue('ADMIN_PASSWORD', 'admin123');

            if (!hash_equals((string) $expectedUsername, $username)
                || !hash_equals((string) $expectedPassword, $password)) {
                respond(401, ['error' => 'Username atau password admin salah.', 'admin' => false]);
            }

            session_regenerate_id(true);
            $_SESSION['levelup_admin'] = true;
            respond(200, ['admin' => true]);
        }
        if (($body['action'] ?? null) === 'admin-logout') {
            unset($_SESSION['levelup_admin']);
            session_regenerate_id(true);
            respond(200, ['admin' => false]);
        }
    }

    if ($method === 'GET' && ($_GET['action'] ?? null) === 'admin-status') {
        respond(200, ['admin' => ($_SESSION['levelup_admin'] ?? false) === true]);
    }

    $isAdmin = ($_SESSION['levelup_admin'] ?? false) === true;
    $isPublicDecrement = $method === 'POST'
        && isset($body)
        && ($body['action'] ?? null) === 'decrement';
    if (in_array($method, ['POST', 'PUT', 'DELETE'], true) && !$isAdmin && !$isPublicDecrement) {
        respond(401, ['error' => 'Login admin diperlukan untuk mengubah stok.', 'admin' => false]);
    }

    $pdo = database();

    if ($method === 'GET') {
        respond(200, ['stock' => fetchStock($pdo)]);
    }

    if ($method === 'POST') {
        if (($body['action'] ?? null) === 'decrement') {
            $id = validateId($body['id'] ?? null);
            $statement = $pdo->prepare(
                'UPDATE stock_items SET quantity = quantity - 1 WHERE id = :id AND quantity > 0'
            );
            $statement->execute(['id' => $id]);
            if ($statement->rowCount() === 0) {
                if (!stockExists($pdo, $id)) {
                    throw new ApiException('Paket stok tidak ditemukan.', 404);
                }
                throw new ApiException('Stok paket ini sudah habis.', 409);
            }
            respond(200, ['stock' => fetchStock($pdo)]);
        }

        $item = validateStockInput($body);
        $id = 'stock-' . bin2hex(random_bytes(12));
        try {
            $statement = $pdo->prepare(
                'INSERT INTO stock_items (id, game_index, package_name, price, quantity)
                 VALUES (:id, :game_index, :package_name, :price, :quantity)'
            );
            $statement->execute([
                'id' => $id,
                'game_index' => $item['gameIndex'],
                'package_name' => $item['name'],
                'price' => $item['price'],
                'quantity' => $item['quantity'],
            ]);
        } catch (PDOException $error) {
            if (isDuplicateName($error)) {
                throw new ApiException('Paket dengan nama tersebut sudah ada untuk game ini.', 409);
            }
            throw $error;
        }
        respond(201, ['stock' => fetchStock($pdo)]);
    }

    $id = validateId($_GET['id'] ?? null);
    if ($method === 'PUT') {
        $item = validateStockInput(readRequestBody());
        try {
            $statement = $pdo->prepare(
                'UPDATE stock_items
                 SET game_index = :game_index, package_name = :package_name, price = :price, quantity = :quantity
                 WHERE id = :id'
            );
            $statement->execute([
                'game_index' => $item['gameIndex'],
                'package_name' => $item['name'],
                'price' => $item['price'],
                'quantity' => $item['quantity'],
                'id' => $id,
            ]);
        } catch (PDOException $error) {
            if (isDuplicateName($error)) {
                throw new ApiException('Paket dengan nama tersebut sudah ada untuk game ini.', 409);
            }
            throw $error;
        }
        if ($statement->rowCount() === 0 && !stockExists($pdo, $id)) {
            throw new ApiException('Paket stok tidak ditemukan.', 404);
        }
    } elseif ($method === 'DELETE') {
        $statement = $pdo->prepare('DELETE FROM stock_items WHERE id = :id');
        $statement->execute(['id' => $id]);
        if ($statement->rowCount() === 0) {
            throw new ApiException('Paket stok tidak ditemukan.', 404);
        }
    }

    respond(200, ['stock' => fetchStock($pdo)]);
} catch (ApiException $error) {
    respond($error->status, ['error' => $error->getMessage()]);
} catch (Throwable $error) {
    error_log('Stock API error: ' . $error->getMessage());
    respond(500, [
        'error' => 'Database tidak dapat diakses. Pastikan ekstensi PHP pdo_mysql aktif, konfigurasi database benar, dan tabel stock_items sudah dibuat.',
    ]);
}
