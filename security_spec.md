# CinePulse — Especificación de Seguridad Firestore (Phase 0)

## 1. Invariantes de datos y relaciones
- **Administrador principal**: `sptifi944@gmail.com` con `request.auth.token.email_verified == true`.
- **Administradores delegados**: `/admins/{adminUid}` solo gestionable por un administrador verificado. Un usuario autenticado solo puede leer su propio `/admins/{uid}` para comprobar su rol.
- **Catálogo (`/titles/{titleId}`)**:
  - Solo un administrador verificado puede crear, editar o borrar títulos.
  - Los usuarios finales autenticados solo pueden leer (`get`/`list`) documentos con `status == 'published'`. Los borradores (`draft`) son invisibles para usuarios no administradores incluso si evitan la interfaz.
  - Todas las URLs (`posterUrl`, `backdropUrl`, `trailerUrl`, `watchUrl`) deben ser vacías, `http(s)://...` o rutas internas de imágenes generadas `/src/assets/images/*.jpg|png|webp`.
  - `createdBy` y `createdAt` son inmutables tras la creación. `updatedAt` siempre debe igualar `request.time`.
- **Ajustes globales (`/settings/global`)**:
  - Solo existe el documento `global`. Lectura por cualquier usuario autenticado (`get` únicamente, `list` denegado). Escritura exclusiva de administradores verificados.
- **Perfil raíz y Mi Lista (`/users/{userId}` y `/users/{userId}/library/{titleId}`)**:
  - Estrictamente privados al propietario (`request.auth.uid == userId`). Sin lecturas globales ni listado de usuarios.
  - Master Gate: para crear una entrada en `library`, deben existir el documento padre `/users/{userId}` y el título `/titles/{titleId}`.
  - `userId`, `titleId` y `createdAt` son inmutables. `progressPercent` acotado a `[0, 100]`.

## 2. "Dirty Dozen" — 12 payloads maliciosos (deben devolver PERMISSION_DENIED)
1. **Usuario no admin crea título**: `{ title: "Hack", ..., status: "published" }` como usuario estándar → DENEGADO.
2. **Suplantación de correo no verificado**: Token con `email: "sptifi944@gmail.com"` y `email_verified: false` intenta crear en `/titles/t1` → DENEGADO.
3. **Lectura de borrador por usuario final**: `get /titles/draft1` donde `status == "draft"` como usuario estándar → DENEGADO.
4. **Listado sin filtro por usuario final**: `list /titles` sin `where('status', '==', 'published')` como usuario estándar → DENEGADO.
5. **Shadow field (campo fantasma) en título**: Admin envía payload válido + `isFreeForever: true` → DENEGADO por `hasOnly`.
6. **Inyección de esquema `javascript:` en `watchUrl`**: Admin intenta guardar `watchUrl: "javascript:alert(1)"` → DENEGADO por regex URL.
7. **Falsificación de timestamp**: Admin crea título con `createdAt` de cliente distinto a `request.time` → DENEGADO.
8. **Auto-asignación de rol admin**: Usuario estándar intenta `set /admins/{suUid}` → DENEGADO.
9. **ID poisoning (1.5 KB)**: Creación en `/titles/aaaa...` (>128 chars o caracteres inválidos) → DENEGADO por `isValidId`.
10. **Modificación de ajustes por usuario final**: Usuario estándar intenta cambiar `maintenanceMode: true` en `/settings/global` → DENEGADO.
11. **Acceso cruzado a Mi Lista**: Usuario A intenta `get` o `list` en `/users/userB/library` → DENEGADO.
12. **Entrada huérfana / progreso inválido en Mi Lista**: Usuario A crea `/users/userA/library/nonexistent` o con `progressPercent: 999` → DENEGADO.
