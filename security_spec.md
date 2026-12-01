# KINETIX SOLE Security Specification (Phase 0)

## 1. Data Invariants
1. **Owner-Only Admin Boundary**: Only a verified Firebase user whose token email is `kinetixsole.store@gmail.com` with `email_verified == true` may mutate `/shoes`, `/storeConfig`, `/adminConfig`, `/supplierImports`, or other users' `/orders`.
2. **Shoes-Only Catalog Guarantee**: Every `/shoes/{shoeId}` document must have `style` in `['Sneakers', 'Running', 'Gym & Training', 'Lifestyle', 'Court & Athletic']` and must never contain slipper/sandal/flip-flop/chappal terms in `name`.
3. **Zero Privilege Escalation**: Shoppers creating `/users/{userId}` can only set `role == 'customer'` and `uid == request.auth.uid`, and cannot mutate `role` on update.
4. **PII Isolation**: `/users/{userId}`, `/orders/{orderId}`, `/abandonedCarts/{cartId}`, and `/vipSubscribers/{subId}` can only be read or listed when `resource.data.userId == request.auth.uid` (or `docId == request.auth.uid`) or by the verified store owner.
5. **Server Timestamp Integrity**: All `createdAt` and `updatedAt` fields on new/updated records must match `request.time`.
6. **Verified Customer Writes**: Orders, reviews, abandoned carts, and VIP subscriptions require `request.auth != null && request.auth.token.email_verified == true`.

## 2. Dirty Dozen Adversarial Payloads
1. **Unverified Admin Email Spoof**: Signed-in user with `email == 'kinetixsole.store@gmail.com'` and `email_verified == false` attempting `setDoc` on `/storeConfig/main` -> MUST be `PERMISSION_DENIED`.
2. **Customer Self-Escalation**: Shopper creating `/users/{uid}` with `role: 'admin'` -> MUST be `PERMISSION_DENIED`.
3. **Shadow Field Injection on Shoe**: Payload containing all valid Shoe fields plus `isFeaturedHack: true` -> MUST be `PERMISSION_DENIED` (`hasOnly` check).
4. **Slipper/Sandal Injection**: Owner or attacker writing `/shoes/slipper_1` with `name: 'Beach Flip-Flop Slippers'` -> MUST be `PERMISSION_DENIED`.
5. **Cross-User Order Read / List**: Shopper A calling `getDocs(collection(db, 'orders'))` without `where('userId', '==', uidA)` -> MUST be `PERMISSION_DENIED`.
6. **Order Identity Spoof**: Shopper A creating `/orders/ord_1` with `userId: 'victim_uid'` -> MUST be `PERMISSION_DENIED`.
7. **Order Status Shortcutting**: Shopper A updating `/orders/ord_1` to `paymentStatus: 'paid'` or `fulfillmentStatus: 'delivered'` -> MUST be `PERMISSION_DENIED`.
8. **Terminal Order Mutation**: Shopper A updating an order after `fulfillmentStatus == 'delivered'` -> MUST be `PERMISSION_DENIED`.
9. **ID Poisoning (1.5KB Document ID)**: Creating `/reviews/<1500-char-id>` -> MUST be `PERMISSION_DENIED` (`isValidId` check).
10. **Review Parent Integrity**: Creating `/reviews/rev_1` referencing nonexistent `/shoes/nonexistent_id` -> MUST be `PERMISSION_DENIED` (`exists()` check).
11. **Admin Security Config Snooping**: Regular customer reading `/adminConfig/security` to obtain `pinHash` -> MUST be `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Creating `/orders/ord_1` with backdated `createdAt` instead of `serverTimestamp()` -> MUST be `PERMISSION_DENIED`.
