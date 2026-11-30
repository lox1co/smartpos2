---
paths:
  - "apps/*/src/modules/**"
---
# Clean Architecture en módulos
- Carga el skill `clean-architecture` antes de crear o mover archivos de un módulo.
- Capas: `domain/ application/ infrastructure/ presentation/`. Dependencias solo hacia adentro; `domain` y `application` no importan expo, drizzle, Nest ni React.
- Puertos en domain/application; adaptadores en infrastructure; composición en un único contenedor.
- Cada caso de uso tiene tests unitarios con fakes de sus puertos.
