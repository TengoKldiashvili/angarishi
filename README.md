# Angarishi • ანგარიში

A Georgian-language accounting prototype connecting purchases, sales, inventory valuation and journal entries.

## Verify the accounting model

Use Node.js 22.13 or newer.

```sh
npm ci
node scripts/check-accounting.mjs
```

The [checks](scripts/check-accounting.mjs) exercise stock limits, rounding, balance, CSV handling and settlement. For example, buying three units for ₾10 and selling one assigns ₾3.33 to the sale and leaves ₾6.67 in inventory.

## Architecture

- [Accounting model](lib/accounting.ts) applies transactions to a copy of the input and computes a trial balance in integer minor units.
- [Workspace](app/workspace.tsx) displays Georgian labels and formats currency for the user.
- [Database schema](db/schema.ts) describes the persistence layer.

The full web experience depends on the original host's identity headers and database bindings. The model checks run independently. Use synthetic transactions when evaluating this prototype.
