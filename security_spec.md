# Security Specification — Friendly Learning

## 1. Data Invariants
- Only the verified admin (`myselfdiyan1@gmail.com` with `email_verified == true` or UID present in `/admins/{uid}`) may create, update, or delete `/courses/{courseId}`, `/coupons/{couponId}`, and `/settings/site`.
- Public users may read `/courses`, `/testimonials`, `/settings/site`, and single `/coupons/{code}` documents (never list all coupons).
- Verified signed-in users may create `/testimonials/{id}` only when `authorId == request.auth.uid`. Only the author or admin may delete.
- `/users/{uid}/enrollments/{courseId}` is strictly scoped to `request.auth.uid == uid` or admin (PII & ownership isolation).
- Client writes to `/admins/{uid}` are denied unconditionally.
- All document IDs match `^[a-zA-Z0-9_\-]+$` and are bounded to 128 chars.
- All string and array fields enforce explicit size ceilings.
- All timestamp fields (`createdAt`, `updatedAt`, `enrolledAt`) require `request.time`.

## 2. Adversarial Payloads Covered
1. Non-admin creating a course -> DENIED (`isAdmin()` gate).
2. Unverified email spoofing admin address -> DENIED (`email_verified == true` check).
3. Shadow field injection (`isAdmin: true`) on testimonial or course create -> DENIED (`hasOnly`).
4. Malicious 1MB string injected into `title` or `comment` -> DENIED (`.size()` limits).
5. Creating a testimonial with forged `authorId` -> DENIED (`data.authorId == request.auth.uid`).
6. Listing `/coupons` as a non-admin student -> DENIED (`allow list: if isAdmin()`).
7. Reading another user's `/users/{otherUid}/enrollments` -> DENIED (`isOwner(uid) || isAdmin()`).
8. Client attempting to write `/admins/{selfUid}` -> DENIED (`allow write: if false`).
9. Setting negative `priceINR: -500` on a course -> DENIED (`data.priceINR >= 0`).
10. Overwriting immutable `createdAt` on course update -> DENIED (`incoming().createdAt == existing().createdAt`).
11. Poisoned document ID with slashes/spaces/oversized string -> DENIED (`isValidId()`).
12. Fake client-side `updatedAt` timestamp -> DENIED (`incoming().updatedAt == request.time`).
