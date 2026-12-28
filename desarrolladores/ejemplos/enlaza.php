<?php
// Enlaza Inventario · cliente para PHP 7.4 o más nuevo (usa la extensión curl).
// Documentación: https://enlazastudio.com/desarrolladores/

class EnlazaError extends Exception
{
    public $estado;
    public $tipo;
    public $detalles;

    public function __construct(string $mensaje, int $estado = 0, string $tipo = '', array $detalles = [])
    {
        parent::__construct($mensaje);
        $this->estado = $estado;
        $this->tipo = $tipo;
        $this->detalles = $detalles;
    }
}

class Enlaza
{
    private $llave;
    private $base;

    public function __construct(string $llave, string $base = 'https://rwbgrlpelywslphswcfd.supabase.co/functions/v1/inventario/v1')
    {
        $this->llave = $llave;
        $this->base = $base;
    }

    public function estado(): array { return $this->pedir('GET', ''); }
    public function productos(array $filtros = []): array { return $this->pedir('GET', '/productos', $filtros); }
    public function guardarProductos(array $productos): array { return $this->pedir('POST', '/productos', [], ['productos' => $productos]); }
    public function ventas(array $filtros = []): array { return $this->pedir('GET', '/ventas', $filtros); }

    /** $extra: bodega, vendedor, fecha, hora, ignorarDesconocidos. */
    public function vender(string $referencia, array $lineas, array $extra = []): array
    {
        return $this->pedir('POST', '/ventas', [], ['referencia' => $referencia, 'lineas' => $lineas] + $extra);
    }

    public function anular(string $referencia, string $motivo = ''): array
    {
        return $this->pedir('POST', '/ventas/anular', [], ['referencia' => $referencia, 'motivo' => $motivo]);
    }

    public function entrada(string $referencia, array $lineas, array $extra = []): array
    {
        return $this->pedir('POST', '/entradas', [], ['referencia' => $referencia, 'lineas' => $lineas] + $extra);
    }

    public function salida(string $referencia, array $lineas, array $extra = []): array
    {
        return $this->pedir('POST', '/salidas', [], ['referencia' => $referencia, 'lineas' => $lineas] + $extra);
    }

    /** Reintenta solo lo que vale la pena: sin red, muchas peticiones o falla del servidor. Repetir no duplica. */
    private function pedir(string $metodo, string $ruta, array $filtros = [], ?array $cuerpo = null): array
    {
        $url = $this->base . $ruta . ($filtros ? '?' . http_build_query($filtros) : '');
        for ($intento = 1; ; $intento++) {
            $ch = curl_init($url);
            $cabeceras = ['Authorization: Bearer ' . $this->llave];
            if ($metodo === 'POST') {
                $cabeceras[] = 'Content-Type: application/json';
                curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($cuerpo));
            }
            curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $cabeceras, CURLOPT_TIMEOUT => 20]);
            $texto = curl_exec($ch);
            $estado = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
            $falloRed = $texto === false ? curl_error($ch) : '';
            curl_close($ch);
            $r = json_decode((string) $texto, true) ?: [];
            if ($estado >= 200 && $estado < 300) return $r;

            $pasajero = $falloRed !== '' || $estado === 429 || ($estado >= 500 && $estado !== 507) || ($r['tipo'] ?? '') === 'ocupado';
            if (!$pasajero || $intento === 3) {
                throw new EnlazaError($r['error'] ?? ($falloRed ?: "Error $estado"), $estado, $r['tipo'] ?? '', $r['detalles'] ?? []);
            }
            sleep($estado === 429 ? 60 : 2 * $intento);
        }
    }
}
