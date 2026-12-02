# Security Specification - Margem Ativa

## Data Invariants
1. A product must have a valid `ownerId` that matches the `auth.uid` of the creator.
2. Only the owner can read, update, or delete their products.
3. The `id` in the document data must match the document ID.
4. `createdAt` must be set to `request.time` on creation and be immutable.
5. `updatedAt` must be updated to `request.time` on every update.
6. Fields like `ownerId` are immutable after creation.
7. Product `type` must be either "metal" or "3d".

## The "Dirty Dozen" Payloads (Denial Tests)

1. **Identity Spoofing**: Creating a product with an `ownerId` different from the authenticated user's UID.
2. **Ghost Field Injection**: Adding a field not defined in the schema (e.g., `isAdmin: true`).
3. **ID Poisoning**: Using a document ID that is excessively long or contains malicious characters.
4. **State Shortcutting**: Updating a product to belong to another user by changing `ownerId`.
5. **Unauthorized Read**: Attempting to get a product document belonging to another user.
6. **Unauthorized Update**: Attempting to update a product document belonging to another user.
7. **Unauthorized Delete**: Attempting to delete a product document belonging to another user.
8. **Resource Poisoning**: Setting `name` or `type` to a value that is too large (e.g., 1MB string).
9. **Timestamp Manipulation**: Manually setting `createdAt` to a past or future date instead of `request.time`.
10. **Immutable Field Change**: Attempting to change `createdAt` during an update.
11. **Invalid Enum**: Setting `type` to a value other than "metal" or "3d".
12. **Unauthenticated Write**: Attempting to create a product without being logged in.

## Test Runner Logic
The `firestore.rules` will be tested using these scenarios to ensure `PERMISSION_DENIED` for all malicious attempts.
