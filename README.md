# ShipNow API · Pre-entrega 2

**ShipNow** es una API REST para una plataforma de logística, desarrollada desde cero con Node.js,
Express y MongoDB para el curso Programación Backend III de Coderhouse.

Esta entrega agrega un **módulo de mocking** bajo `/api/mocks`: genera usuarios, repartidores,
pedidos y entregas de prueba, los muestra sin guardarlos o los carga en MongoDB respetando las
relaciones entre ellos. Para eso suma los modelos de pedidos y entregas, con endpoints de consulta.

Se construye sobre la [pre-entrega 1](https://github.com/mcornejov/coderhouse-backend3-preentrega1):
Products y Users organizados en capas, configuración de entorno validada al arrancar y constantes
del dominio.

## Contenido

- [Cómo correr el proyecto](#cómo-correr-el-proyecto)
- [Datos de prueba (mocks)](#datos-de-prueba-mocks)
  - [Cómo probarlos](#cómo-probarlos)
  - [Diferencias con el ejemplo de la consigna](#diferencias-con-el-ejemplo-de-la-consigna)
  - [Qué datos se generan](#qué-datos-se-generan)
  - [Relaciones en la carga combinada](#relaciones-en-la-carga-combinada)
  - [Validaciones](#validaciones)
- [Arquitectura por capas](#arquitectura-por-capas)
  - [Por qué separé esta lógica entre Service y Repository](#por-qué-separé-esta-lógica-entre-service-y-repository)
- [Constantes del dominio](#constantes-del-dominio)
- [Otros endpoints](#otros-endpoints)
- [Formato de las respuestas](#formato-de-las-respuestas)
- [Tests](#tests)

## Cómo correr el proyecto

Requisitos: Node.js 20.19 o superior y una base MongoDB (local o Atlas). Si no tienes MongoDB
instalado, puedes levantar uno en un contenedor:
`docker run -d --name shipnow-mongo -p 27017:27017 docker.io/library/mongo:8`.

```bash
git clone https://github.com/mcornejov/coderhouse-backend3-preentrega2.git
cd coderhouse-backend3-preentrega2

pnpm install          # también funciona con: npm install
cp .env.example .env  # y ajusta los valores si hace falta
pnpm start            # o: npm start
```

El servidor queda en `http://localhost:8080` (o el puerto definido en `PORT`). `pnpm dev` lo reinicia
al guardar cambios y `pnpm test` ejecuta los tests.

### Variables de entorno

Las tres son obligatorias. [`.env.example`](.env.example) trae valores de uso local, sin credenciales.

| Variable | Descripción | Ejemplo |
|---|---|---|
| `PORT` | Puerto del servidor HTTP (entero entre 1 y 65535) | `8080` |
| `MONGODB_URI` | Cadena de conexión a MongoDB (`mongodb://` o `mongodb+srv://`) | `mongodb://127.0.0.1:27017/shipnow` |
| `NODE_ENV` | `development`, `test` o `production` | `development` |

[`src/config/env.config.js`](src/config/env.config.js) es el único archivo que lee `process.env`: carga
`.env`, valida las variables y exporta un objeto `config` congelado. Si falta una variable o tiene un
valor inválido, la aplicación no arranca y termina con código de salida 1. Por ejemplo, sin `MONGODB_URI`:

```text
Configuración de entorno inválida. La aplicación no puede iniciar:
  - Falta MONGODB_URI: cadena de conexión a MongoDB.
Revisa el archivo .env (puedes partir de .env.example).
```

## Datos de prueba (mocks)

El router `/api/mocks` es una herramienta de desarrollo: permite poblar la base y revisar la forma de
los datos sin cargarlos a mano.

> Con `NODE_ENV=production` este router no se monta y todas sus rutas responden
> `404 ROUTE_NOT_FOUND`, para que nadie pueda llenar una base real con datos falsos.
> Para probarlo usa `development`, que es el valor de `.env.example`.

| Método | Ruta | Qué hace | ¿Guarda en MongoDB? | Respuestas |
|---|---|---|---|---|
| `GET` | `/api/mocks/users?qty=N` | Devuelve N usuarios falsos (clientes y repartidores) | No | 200, 400 |
| `GET` | `/api/mocks/drivers?qty=N` | Devuelve N repartidores falsos | No | 200, 400 |
| `GET` | `/api/mocks/orders?qty=N` | Devuelve N pedidos falsos | No | 200, 400 |
| `GET` | `/api/mocks/deliveries?qty=N` | Devuelve N entregas falsas | No | 200, 400 |
| `POST` | `/api/mocks/seed?qty=N` | Inserta N usuarios falsos | **Sí** | 201, 400, 500 |
| `POST` | `/api/mocks/generateData` | Inserta usuarios, pedidos y entregas relacionados | **Sí** | 201, 400, 500 |

`qty` es un entero entre 1 y 100. En los `GET` es opcional (por defecto 50); en `POST /seed` es
obligatorio. `GET /api/mocks/mockingusers` y `GET /api/mocks/mockingorders` equivalen a `/users` y
`/orders`: son los nombres de ruta usados en el material del curso.

### Cómo probarlos

Los resultados de esta guía corresponden a una **base de datos vacía** y al servidor levantado con
`pnpm start`.

**1. Ver datos sin guardarlos**

```bash
curl "http://localhost:8080/api/mocks/users?qty=2"
```

```json
{
  "status": "success",
  "payload": [
    {
      "firstName": "Mayte",
      "lastName": "Valentín Santiago",
      "email": "mayte.valentin.santiago.e309c9@test.com",
      "role": "user",
      "isAvailable": true
    },
    {
      "firstName": "Rodrigo",
      "lastName": "Ojeda Urrutia",
      "email": "rodrigo.ojeda.urrutia.edbfb7@test.com",
      "role": "driver",
      "isAvailable": true
    }
  ]
}
```

Los nombres cambian en cada llamada. `GET /api/users` sigue devolviendo una lista vacía: nada se guardó.

**2. Cargar usuarios**

```bash
curl -X POST "http://localhost:8080/api/mocks/seed?qty=10"
```

```json
{ "status": "success", "payload": { "insertados": 10, "coleccion": "users" } }
```

Ahora `GET /api/users` muestra 10 usuarios: 7 clientes y 3 repartidores.

**3. Cargar usuarios, pedidos y entregas relacionados**

```bash
curl -X POST http://localhost:8080/api/mocks/generateData \
  -H "Content-Type: application/json" \
  -d '{"users": 10, "orders": 20, "deliveries": 5}'
```

```json
{
  "status": "success",
  "payload": [
    { "insertados": 10, "coleccion": "users" },
    { "insertados": 20, "coleccion": "orders" },
    { "insertados": 5, "coleccion": "deliveries" }
  ]
}
```

**4. Revisar lo cargado**

```bash
curl http://localhost:8080/api/orders
curl "http://localhost:8080/api/deliveries?status=assigned"
```

Cada pedido trae el resumen de su cliente, y cada entrega, el de su pedido y su repartidor.

### Diferencias con el ejemplo de la consigna

El comportamiento es el del ejemplo; la forma de la respuesta sigue las reglas del proyecto:

- Toda respuesta va dentro de `{ "status", "payload" }`, el formato común de la API desde la
  pre-entrega 1. El arreglo de usuarios y el resumen de la carga están en `payload`.
- Los usuarios llevan los campos del modelo (`firstName`, `lastName`, `email`, `role`) y los roles de
  las constantes: `user` es el cliente y `driver`, el repartidor.
- `coleccion` informa el nombre real de la colección en MongoDB (`users`).

### Qué datos se generan

| Dato | Campos | Reglas |
|---|---|---|
| Usuario | `firstName`, `lastName`, `email`, `password`, `role`, `isAvailable` | Cerca del 30 % son repartidores (`role: driver`) y el resto clientes (`role: user`); la cantidad se redondea, así que con 1 usuario no hay repartidores y con 2 hay 1. El email se arma con el nombre más un sufijo aleatorio, para que no se repita. La contraseña de todos es `coder123` y se guarda como hash de bcrypt; nunca aparece en las respuestas. `isAvailable` indica si un repartidor puede tomar una entrega |
| Pedido | `customer`, `items[{ name, quantity, price }]`, `deliveryAddress`, `total`, `status`, `priority` | De 1 a 3 items. `total` es la suma de cantidad × precio. Nace en estado `created`. La prioridad es `low`, `normal` o `high` |
| Entrega | `order`, `driver`, `status`, `priority` | Con repartidor queda `assigned`; sin repartidor, `pending` y con `driver: null`. Hereda la prioridad de su pedido |

Los generadores están en [`src/mocks/`](src/mocks) y toman roles, estados y prioridades de
[`src/constants/index.js`](src/constants/index.js).

### Relaciones en la carga combinada

`POST /api/mocks/generateData` inserta en este orden, porque cada dato depende del anterior:

1. **Usuarios.** Clientes y repartidores.
2. **Pedidos.** Cada uno se asocia a un cliente de la misma carga, nunca a un repartidor. Si la
   petición no trae `users`, se usan los clientes que ya existan en la base.
3. **Entregas.** Cada una se crea para un pedido distinto de la misma carga. Mientras queden
   repartidores disponibles **en la base** (los de esta carga o los de cargas anteriores), la entrega
   se asigna a uno: el repartidor pasa a `isAvailable: false` y el pedido a `assigned`. Las entregas
   que no alcanzan repartidor quedan `pending` y su pedido sigue en `created`.

Por ejemplo, sobre una base sin repartidores libres, `{"users": 10, "orders": 6, "deliveries": 5}`
genera 3 repartidores: 3 entregas quedan asignadas y 2 pendientes. En el paso 3 de la guía las 5
entregas quedan asignadas, porque además de los 3 repartidores nuevos están los 3 del paso 2.

Cada repartidor se reserva en una sola operación de la base, de modo que dos cargas simultáneas no
pueden asignar al mismo repartidor.

### Validaciones

Toda cantidad inválida responde `400 INVALID_MOCK_AMOUNT` y no inserta nada:

- `qty` ausente en `POST /seed`, o que no sea un entero entre 1 y 100.
- En `generateData`: un cuerpo que no sea un objeto (por ejemplo, un arreglo), una cantidad que no sea
  un entero entre 0 y 100, o las tres cantidades en 0.
- `deliveries` mayor que `orders` (cada entrega necesita un pedido de la misma carga).
- `orders` mayor que 0 cuando no hay clientes en la petición ni en la base.

Si la base de datos falla durante una carga, la respuesta es `500 MOCK_GENERATION_ERROR` y el detalle
queda en la consola del servidor. La carga no usa transacciones: ante una falla a mitad de camino
pueden quedar guardados los datos de los pasos anteriores.

## Arquitectura por capas

```text
Petición HTTP → Router → Controller → Service → Repository → Model → MongoDB
```

| Capa | Carpeta | Responsabilidad |
|---|---|---|
| Router | `src/routes/` | Asocia cada path y verbo con un método del controller. No valida ni consulta |
| Controller | `src/controllers/` | Toma `params`, `query` y `body`, llama al service y responde. No conoce Mongoose |
| Service | `src/services/` | Valida los datos y aplica las reglas de negocio. No recibe `req` ni `res` |
| Repository | `src/repositories/` | Consulta y guarda. Es la única capa que usa los modelos y devuelve objetos planos |
| Model | `src/models/` | Define el esquema del documento. No contiene lógica |

Además: `src/config/` (entorno y conexión), `src/constants/` (valores del dominio), `src/mocks/`
(generadores de datos falsos), `src/middlewares/` (errores) y `src/utils/`.

El módulo de mocks sigue el mismo flujo. `mocks.router.js` solo conecta rutas con `MocksController`;
el controller delega en `MocksService`, que valida las cantidades y decide el orden de la carga y las
relaciones; los datos se guardan a través de los repositories de usuarios, pedidos y entregas. Los
generadores de `src/mocks/` son funciones que solo producen objetos: no conocen Express ni la base.

Cada capa recibe por constructor la capa de la que depende, lo que permite probar un service con
repositories simulados, sin base de datos. [`tests/architecture.test.js`](tests/architecture.test.js)
lee el código fuente y falla si un controller importa un repository o un modelo, si un service usa
`req`/`res`, si un router contiene lógica o si aparece `process.env` fuera de la configuración.

### Por qué separé esta lógica entre Service y Repository

El criterio: **el service responde "qué se puede hacer y con qué datos"; el repository responde "cómo
se busca y cómo se guarda"**.

| Decisión | Dónde quedó | Por qué |
|---|---|---|
| El estado de un producto se deriva del stock y el catálogo muestra por defecto solo lo disponible | Service | Son reglas del negocio; el repository solo filtra por el estado que le indiquen |
| Los productos eliminados no aparecen en ninguna consulta (borrado lógico) | Repository | El filtro se aplica en un solo lugar y nadie puede olvidarlo |
| Normalizar el email, rechazar duplicados y guardar el hash de la contraseña | Service | Son las reglas del registro de un usuario |
| El hash de la contraseña nunca sale de la base, y el email duplicado en una carrera se detecta con el índice único | Repository y Model | Son garantías de la persistencia; el resto no conoce códigos de MongoDB |
| Cuántos datos de prueba generar, en qué orden y cómo se relacionan | Service (`MocksService`) | Es la regla de la carga; los repositories solo insertan |
| Reservar un repartidor disponible sin que dos peticiones tomen el mismo | Repository | Depende de una operación atómica de la base |

## Constantes del dominio

[`src/constants/index.js`](src/constants/index.js) define los valores fijos con `Object.freeze`;
`src/utils/constants.js` los reexporta.

| Constante | Valores |
|---|---|
| `USER_ROLES` | `admin`, `user`, `driver`, `store` |
| `PRODUCT_STATUS` | `available`, `out_of_stock` |
| `ORDER_STATUS` | `created`, `assigned`, `picked_up`, `in_transit`, `delivered`, `cancelled` |
| `DELIVERY_STATUS` | `pending`, `assigned`, `in_transit`, `delivered`, `cancelled` |
| `DELIVERY_PRIORITY` | `low`, `normal`, `high` |
| `MOCK_LIMITS` | Cantidad por defecto (50), máximo por petición (100) y proporción de repartidores (0,3) |

Modelos, services y generadores de mocks importan estas constantes. Un test recorre `src/` y falla si
un rol, un estado o una prioridad se asigna o se compara con un texto escrito a mano, o si alguno de
esos valores aparece como texto en services, mocks o modelos.

## Otros endpoints

| Método | Ruta | Descripción | Respuestas |
|---|---|---|---|
| `GET` | `/api/products` | Lista productos. Por defecto solo los disponibles; `?status=out_of_stock` o `?status=all` cambia el filtro | 200, 400 |
| `GET` | `/api/products/:pid` | Devuelve un producto | 200, 400, 404 |
| `POST` | `/api/products` | Crea un producto (`name`, `price`, `stock`, `description`) | 201, 400 |
| `PUT` | `/api/products/:pid` | Actualiza los campos enviados | 200, 400, 404 |
| `DELETE` | `/api/products/:pid` | Elimina un producto (borrado lógico) | 200, 400, 404 |
| `GET` | `/api/users` | Lista usuarios; `?role=driver` filtra por rol | 200, 400 |
| `GET` | `/api/users/:uid` | Devuelve un usuario | 200, 400, 404 |
| `POST` | `/api/users` | Registra un usuario (`firstName`, `lastName`, `email`, `password`, `role`) | 201, 400, 409 |
| `PUT` | `/api/users/:uid` | Actualiza `firstName`, `lastName` o `role` | 200, 400, 404 |
| `DELETE` | `/api/users/:uid` | Elimina un usuario | 200, 400, 404 |
| `GET` | `/api/orders` | Lista pedidos con el resumen de su cliente; `?status=created` filtra por estado | 200, 400 |
| `GET` | `/api/orders/:oid` | Devuelve un pedido | 200, 400, 404 |
| `GET` | `/api/deliveries` | Lista entregas con el resumen de su pedido y repartidor; `?status=pending` filtra | 200, 400 |
| `GET` | `/api/deliveries/:did` | Devuelve una entrega | 200, 400, 404 |

En esta entrega los pedidos y las entregas solo se consultan; se crean con la carga de datos de
prueba. Todos los listados devuelven como máximo 100 elementos, del más nuevo al más antiguo, sin
paginación. No hay autenticación: todos los endpoints son de acceso libre.

## Formato de las respuestas

```json
{ "status": "success", "payload": {} }
```

```json
{ "status": "error", "error": "ORDER_NOT_FOUND", "message": "No se encontró el pedido solicitado" }
```

Los services lanzan un `AppError` con una entrada del catálogo de
[`src/utils/errors.js`](src/utils/errors.js), donde están todos los códigos con su status y mensaje;
el middleware de errores es el único que arma la respuesta. Los propios de esta entrega:

| Código | Status | Cuándo |
|---|---|---|
| `INVALID_MOCK_AMOUNT` | 400 | La cantidad de datos de prueba pedida no es válida |
| `ORDER_NOT_FOUND`, `DELIVERY_NOT_FOUND` | 404 | El pedido o la entrega no existe |
| `MOCK_GENERATION_ERROR` | 500 | La base de datos falló al guardar los datos de prueba |

## Tests

```bash
pnpm test                               # o: npm test
pnpm exec mocha tests/mocks.api.test.js # un solo archivo (con npm: npx mocha ...)
```

No hace falta tener MongoDB instalado ni un archivo `.env`: la suite levanta una base en memoria con
`mongodb-memory-server` (la primera ejecución descarga el binario de MongoDB) y define sus propias
variables de entorno, así que nunca toca la base de desarrollo.

Del módulo de mocks se prueba: la forma de los datos generados (`tests/mocks.generators.test.js`); la
validación de cantidades, el orden de la carga y las relaciones con repositories simulados
(`tests/mocks.service.test.js`); y los endpoints contra la base (`tests/mocks.api.test.js`): que las
vistas previas no guardan, que cada pedido queda con un cliente real y cada entrega con su pedido y
repartidor, que cargas simultáneas no comparten repartidor y que en producción las rutas no existen.
El resto de los archivos cubre configuración, productos, usuarios, pedidos, entregas y las reglas de
dependencia entre capas.
