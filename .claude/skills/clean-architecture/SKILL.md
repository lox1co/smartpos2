---
name: clean-architecture
description: Clean Architecture del POS (domain, application, infrastructure, presentation) para módulos del móvil y del backend — regla de dependencia, puertos y adaptadores, casos de uso, inyección y pruebas por capa. Úsalo al crear o modificar cualquier módulo, caso de uso, repositorio o pantalla.
---
# Clean Architecture

## Capas por módulo (móvil y backend)
```
modules/<nombre>/
  domain/          entidades, value objects, reglas de negocio, PUERTOS (interfaces). Sin frameworks.
  application/     casos de uso (uno por acción: CreateSale, OpenShift…). Orquestan dominio + puertos.
  infrastructure/  ADAPTADORES: repos Drizzle, cliente HTTP, expo-sqlite, impresora, JWT, Nest providers.
  presentation/    móvil: hooks y componentes · backend: controllers y DTOs (Zod).
```
**Regla de dependencia**: `presentation → application → domain` e `infrastructure → application/domain` (implementa puertos).
`domain` no importa nada de afuera (salvo `packages/core` y tipos de `packages/contracts`). `application` no importa `infrastructure`.
La composición (qué adaptador va con qué puerto) ocurre en UN lugar: móvil `src/app/container.ts`; backend, los `providers` de cada `*.module.ts`.

## Mapa al monorepo
- `packages/core` = dominio puro compartido (dinero, impuestos). `packages/contracts` = fronteras (Zod) entre cliente y servidor.
- SQLite (móvil) y PostgreSQL (backend) viven SOLO en `infrastructure/`. El dominio no sabe qué BD hay.
- Pantallas de `app/` solo componen `presentation` de los módulos.

## Casos de uso y puertos (patrón)
```ts
// domain/ports.ts
export interface SaleRepository { save(sale: Sale, outbox: OutboxEvent): Promise<void> }   // atómico en infra
export interface IdGenerator { next(): string }
export interface Clock { now(): number }

// application/create-sale.ts
export class CreateSale {
  constructor(private repo: SaleRepository, private ids: IdGenerator, private clock: Clock) {}
  async execute(cmd: CreateSaleCommand): Promise<SaleId> { /* valida, calcula con core, construye Sale, repo.save */ }
}
```
Ejemplo completo en `references/example-create-sale.md`.

## Reglas
1. La lógica de negocio vive en `domain`/`application`; controllers, hooks y pantallas no calculan ni consultan BD.
2. Un caso de uso = una responsabilidad pública (`execute`). Recibe y devuelve objetos simples/contratos, no entidades de ORM ni `Request`.
3. Los puertos los define quien los usa (domain/application), no la infraestructura.
4. Mappers explícitos entre fila de BD ↔ entidad ↔ contrato. No filtres tipos de Drizzle/Prisma/Nest a capas internas.
5. Inyección por constructor/parámetro. Nada de singletons importados dentro de casos de uso.
6. CRUD trivial: el caso de uso puede ser delgado, pero la capa existe (consistencia > atajo).
7. Offline/sync: el puerto de persistencia garantiza la transacción venta + stock + outbox; el caso de uso no conoce SQL.

## Pruebas por capa
- domain/application: unitarias con fakes en memoria de los puertos (rápidas, sin BD ni red).
- infrastructure: integración (SQLite en memoria / BD de prueba PostgreSQL) contra el puerto real.
- presentation: componentes con casos de uso falsos; controllers con e2e.

## Anti-patrones (bloquean la revisión)
Importar `expo-sqlite`/`drizzle`/`@nestjs/*` desde domain o application · lógica de impuestos en un componente · un caso de uso que llama a otro módulo por su infraestructura · entidades = tablas · interfaces de puertos en `infrastructure/` · barril `index.ts` que reexporta infra a capas internas.

## Verificación automática
Reglas de capas con `dependency-cruiser`: ver `references/dependency-cruiser.md` y úsalas en `pnpm lint`/CI (tarea de la Fase 0).
