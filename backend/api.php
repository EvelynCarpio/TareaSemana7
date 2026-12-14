<?php
// Cabeceras para permitir peticiones desde Angular y devolver JSON
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;


function conectar() {
    $host = "localhost";
    $bd = "facturas_deber";
    $usuario = "root";
    $password = ""; 

    return new PDO(
        "mysql:host=$host;port=3307;dbname=$bd;charset=utf8mb4",
        $usuario,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
        ]
    );
}


function consultar($pdo, $sql, $params = [], $soloUno = false) {
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return $soloUno ? $stmt->fetch() : $stmt->fetchAll();
}

// Factur PDF
function obtenerFacturaCompleta($pdo, $id) {
    $factura = consultar($pdo, "SELECT * FROM facturas WHERE id = ?", [$id], true);
    if (!$factura) return null;

    
    $factura['empresa'] = !empty($factura['empresa_id'])
        ? consultar($pdo, "SELECT * FROM empresas WHERE id = ?", [$factura['empresa_id']], true)
        : consultar($pdo, "SELECT * FROM empresas LIMIT 1", [], true);

    
    $factura['cliente'] = consultar($pdo, "SELECT * FROM clientes WHERE id = ?", [$factura['cliente_id']], true);
    
    $factura['detalles'] = consultar($pdo, "
        SELECT d.*, p.nombre AS producto_nombre, p.codigo AS producto_codigo
        FROM detalle_facturas d
        LEFT JOIN productos p ON d.producto_id = p.id
        WHERE d.factura_id = ?", [$id]);

    $factura['pagos'] = consultar($pdo, "SELECT * FROM pagos WHERE factura_id = ?", [$id]);

    return $factura;
}


try {
    $pdo = conectar();
    $accion = $_GET['accion'] ?? $_GET['op'] ?? '';
    $id = $_GET['id'] ?? null;

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        switch ($accion) {
            case 'empresas':
                echo json_encode(consultar($pdo, "SELECT * FROM empresas"));
                break;

            case 'clientes':
                echo $id 
                    ? json_encode(consultar($pdo, "SELECT * FROM clientes WHERE id = ?", [$id], true))
                    : json_encode(consultar($pdo, "SELECT * FROM clientes"));
                break;

            case 'productos':
                echo json_encode(consultar($pdo, "SELECT * FROM productos"));
                break;

            case 'facturas':
                $sql = "SELECT f.*, c.nombres AS cliente_nombre, c.identificacion AS cliente_identificacion
                        FROM facturas f
                        INNER JOIN clientes c ON f.cliente_id = c.id
                        ORDER BY f.id DESC";
                echo json_encode(consultar($pdo, $sql));
                break;

            case 'factura_completa':
                if (!$id) {
                    http_response_code(400);
                    echo json_encode(['error' => 'Falta el parámetro id']);
                    break;
                }
                $factura = obtenerFacturaCompleta($pdo, $id);
                if (!$factura) http_response_code(404);
                echo json_encode($factura ?: ['error' => 'Factura no encontrada']);
                break;

            default:
                echo json_encode(['mensaje' => 'API activa. Usa ?accion=facturas o ?accion=factura_completa&id=1']);
        }
    }
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Error de BD', 'detalle' => $e->getMessage()]);
}