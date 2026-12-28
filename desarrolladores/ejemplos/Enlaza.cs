// Enlaza Inventario · cliente para C# (.NET Framework 4.5+ o .NET moderno, sin librerías).
// Documentación: https://enlazastudio.com/desarrolladores/
// Los métodos reciben y devuelven JSON como texto: léelo con la librería que ya uses (System.Text.Json, Newtonsoft...).
using System;
using System.Net.Http;
using System.Text;
using System.Threading;

public class EnlazaError : Exception
{
    public int Estado { get; private set; }
    public string Respuesta { get; private set; }

    public EnlazaError(int estado, string respuesta) : base("Enlaza respondió " + estado + ": " + respuesta)
    {
        Estado = estado;
        Respuesta = respuesta;
    }
}

public class Enlaza
{
    private readonly HttpClient http = new HttpClient();
    private readonly string baseUrl;

    public Enlaza(string llave, string baseUrl = "https://rwbgrlpelywslphswcfd.supabase.co/functions/v1/inventario/v1")
    {
        this.baseUrl = baseUrl;
        http.Timeout = TimeSpan.FromSeconds(20);
        http.DefaultRequestHeaders.Add("Authorization", "Bearer " + llave);
    }

    public string Estado() { return Pedir("", null); }
    public string Productos(string filtros = "") { return Pedir("/productos" + filtros, null); }
    public string GuardarProductos(string json) { return Pedir("/productos", json); }
    public string Ventas(string filtros = "") { return Pedir("/ventas" + filtros, null); }

    // json: {"referencia":"F-1","bodega":"Casa Matriz","lineas":[{"codigo":"CL-25","cantidad":3}]}
    public string Vender(string json) { return Pedir("/ventas", json); }
    public string Anular(string json) { return Pedir("/ventas/anular", json); }
    public string Entrada(string json) { return Pedir("/entradas", json); }
    public string Salida(string json) { return Pedir("/salidas", json); }

    // Reintenta solo lo que vale la pena: sin red, muchas peticiones o falla del servidor. Repetir no duplica.
    private string Pedir(string ruta, string json)
    {
        for (var intento = 1; ; intento++)
        {
            var estado = 0;
            var texto = "";
            try
            {
                var r = json == null
                    ? http.GetAsync(baseUrl + ruta).Result
                    : http.PostAsync(baseUrl + ruta, new StringContent(json, Encoding.UTF8, "application/json")).Result;
                estado = (int)r.StatusCode;
                texto = r.Content.ReadAsStringAsync().Result;
            }
            catch (AggregateException e)
            {
                texto = e.GetBaseException().Message;
            }
            if (estado >= 200 && estado < 300) return texto;

            var pasajero = estado == 0 || estado == 429 || (estado >= 500 && estado != 507) || texto.Contains("\"tipo\":\"ocupado\"");
            if (!pasajero || intento == 3) throw new EnlazaError(estado, texto);
            Thread.Sleep(estado == 429 ? 60000 : 2000 * intento);
        }
    }
}
