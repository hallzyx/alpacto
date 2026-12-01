# Rollback: avisos por Telegram (n8n)

Punto de guardado del código: etiqueta Git `pre-n8n-telegram` (commit `63b9350`,
la versión desplegada antes de esta integración).

## Qué toca esta integración en los datos

- **Sin migraciones** y sin cambios de esquema.
- **No escribe** en Postgres: solo lee para armar los avisos.
- Los contactos, códigos e historial viven en las tablas de n8n.
- No cambia el contrato, los pagos, MinIO, Redis ni los volúmenes.

Por eso **volver atrás no requiere restaurar la base de datos**.

## Antes de desplegar: respaldo preventivo

En el VPS, dentro de una carpeta con espacio libre (`df -h .`):

```bash
docker exec alpacto-postgres pg_dump -U alpacto -d alpacto -Fc > alpacto-pre-n8n.dump
```

Comprueba que el respaldo se puede leer (debe listar tablas):

```bash
docker exec -i alpacto-postgres pg_restore -l < alpacto-pre-n8n.dump | head -30
```

Si tu usuario o base no son `alpacto`, usa tus valores de `POSTGRES_USER` y `POSTGRES_DB`.
Guarda también una copia fuera del VPS. El archivo contiene datos de usuarios: no lo subas a Git.

## Nivel 1: apagar los avisos (primera opción)

1. En Dokploy, deja vacía `N8N_WEBHOOK_BASE_URL`.
2. Redespliega (o recrea `api` y `ayni`).

La app deja de llamar a n8n y se oculta el botón «Conectar Telegram».

Para frenar solo los mensajes, sin redesplegar: despublica en n8n el flujo
«Alpacto - Centro de notificaciones». La app sigue funcionando.

## Nivel 2: revertir el código

Busca el commit de la integración y reviértelo (crea un commit nuevo, no borra historia):

```bash
git log --oneline pre-n8n-telegram..main
```

```bash
git revert <hash-del-commit>
```

```bash
git push origin main
```

Luego pulsa **Deploy** en Dokploy.

## Nivel 3: volver exactamente al punto de guardado

Solo si el nivel 2 no sirve. En Dokploy, cambia la rama a desplegar por una creada
desde la etiqueta (la etiqueta debe estar subida al remoto):

```bash
git push origin pre-n8n-telegram
```

```bash
git push origin pre-n8n-telegram^{commit}:refs/heads/rollback-pre-n8n
```

Selecciona la rama `rollback-pre-n8n` en Dokploy y despliega. No hace falta `reset --hard`.

## Reglas para no dañar datos

- No borres volúmenes ni uses `docker compose down -v`.
- No ejecutes `docker volume prune`, `docker system prune --volumes` ni el seed con reinicio.
- No recrees el proyecto en Dokploy (cambiaría el prefijo de los volúmenes).

## Restaurar la base (solo ante corrupción comprobada)

**Destructivo:** reemplaza los datos actuales y pierde todo lo registrado después del
respaldo. La blockchain no retrocede, así que órdenes y pagos posteriores quedarían
desalineados. Antes de hacerlo, genera otro `pg_dump` del estado actual.

```bash
docker stop alpacto-api alpacto-ayni
```

```bash
docker exec -i alpacto-postgres pg_restore -U alpacto -d alpacto --clean --if-exists --single-transaction < alpacto-pre-n8n.dump
```

```bash
docker start alpacto-api alpacto-ayni
```

## Comprobación después de cualquier rollback

```bash
docker exec alpacto-postgres psql -U alpacto -d alpacto -c "select count(*) from orders;"
```

```bash
docker logs --since 10m alpacto-api 2>&1 | grep -ciE "NOAUTH|notifications"
```

Entra a la web, abre una orden y revisa que los lotes y pagos se vean como antes.
