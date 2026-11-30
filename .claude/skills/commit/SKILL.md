---
name: commit
description: Crea un commit en formato Conventional Commits y en español a partir de los cambios en staging; úsala cuando quieras confirmar lo que ya has añadido con git add.
disable-model-invocation: true
---

# Commit

Sigue estos pasos en orden:

1. Lee los cambios en staging con `git diff --staged`.
2. Si no hay nada en staging, avisa al usuario y detente. Nunca hagas `git add` por tu cuenta.
3. Detente y avisa al usuario, sin hacer el commit, si los cambios incluyen:
   - `.env` (salvo `.env.example` sin valores reales), `supabase_Cred.txt`, `Link Repo.txt` o `.claude/settings.local.json`;
   - cualquier cosa que parezca una credencial: contraseñas, tokens, claves de API, cadenas de conexión con usuario y contraseña, claves de Supabase (`sb_secret_…`, `sb_publishable_…`, JWT que empiezan con `eyJ`, en especial la `service_role`) o la contraseña de la base de datos;
   - archivos de `catalogo_demo_estudiantes/` modificados (es del profesor y no se cambia, PRD S48).
4. Escribe el mensaje en formato Conventional Commits con uno de estos tipos: `feat`, `fix`, `docs`, `test`, `refactor` o `chore`. Escríbelo en español y con un máximo de 72 caracteres (p. ej. `feat: validar franjas de 30 min en la reserva`, `feat(db): agregar tabla de reservas` o `docs: actualizar el PRD a la versión 1.6`).
5. Muestra el mensaje al usuario y haz el commit con `git commit -m "<mensaje>"`. Nunca hagas `git push`.
