# backend test report

Generated: 2026-12-12T08:27:47.560Z

| Total tests | Passed | Failed | Skipped | Suites |
|---|---|---|---|---|
| 145 | 145 | 0 | 0 | 13 |

## Coverage (overall)

| Statements | Branches | Functions | Lines |
|---|---|---|---|
| 98.29% | 87.89% | 100% | 98.95% |

## Coverage by file

| File | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| src\app.ts | 97.67% | 83.33% | 100% | 100% |
| src\common\constants\index.ts | 100% | 100% | 100% | 100% |
| src\common\exceptions\app-error.ts | 100% | 57.14% | 100% | 100% |
| src\common\interfaces\auth-context.ts | 100% | 100% | 100% | 100% |
| src\common\utils\async-handler.ts | 100% | 100% | 100% | 100% |
| src\common\utils\dates.ts | 100% | 100% | 100% | 100% |
| src\common\utils\hash.ts | 100% | 100% | 100% | 100% |
| src\common\utils\logger.ts | 100% | 83.33% | 100% | 100% |
| src\common\utils\money.ts | 100% | 100% | 100% | 100% |
| src\common\utils\prisma-errors.ts | 100% | 100% | 100% | 100% |
| src\config\database.config.ts | 100% | 100% | 100% | 100% |
| src\config\environment.config.ts | 100% | 100% | 100% | 100% |
| src\config\redis.config.ts | 100% | 100% | 100% | 100% |
| src\container.ts | 100% | 100% | 100% | 100% |
| src\infrastructure\cache\cache.service.ts | 100% | 100% | 100% | 100% |
| src\infrastructure\database\prisma-transaction-runner.ts | 100% | 100% | 100% | 100% |
| src\infrastructure\redis\redis.service.ts | 100% | 100% | 100% | 100% |
| src\infrastructure\security\password-hasher.ts | 100% | 100% | 100% | 100% |
| src\infrastructure\security\token.service.ts | 87.09% | 77.77% | 100% | 90% |
| src\middleware\authentication.middleware.ts | 100% | 100% | 100% | 100% |
| src\middleware\authorization.middleware.ts | 100% | 100% | 100% | 100% |
| src\middleware\error-handler.middleware.ts | 100% | 100% | 100% | 100% |
| src\middleware\rate-limit.middleware.ts | 100% | 100% | 100% | 100% |
| src\middleware\validation.middleware.ts | 95.45% | 83.33% | 100% | 94.73% |
| src\modules\auth\controllers\auth.controller.ts | 100% | 71.42% | 100% | 100% |
| src\modules\auth\dto\auth.dto.ts | 100% | 100% | 100% | 100% |
| src\modules\auth\repositories\refresh-token.repository.ts | 91.66% | 0% | 100% | 100% |
| src\modules\auth\services\auth.service.ts | 94.2% | 83.33% | 100% | 95.31% |
| src\modules\auth\services\token-session.service.ts | 100% | 100% | 100% | 100% |
| src\modules\bookings\controllers\booking.controller.ts | 100% | 100% | 100% | 100% |
| src\modules\bookings\dto\booking.dto.ts | 100% | 100% | 100% | 100% |
| src\modules\bookings\entities\booking.entity.ts | 100% | 100% | 100% | 100% |
| src\modules\bookings\repositories\booking.repository.ts | 100% | 75% | 100% | 100% |
| src\modules\bookings\services\booking.service.ts | 100% | 100% | 100% | 100% |
| src\modules\events\controllers\event.controller.ts | 100% | 100% | 100% | 100% |
| src\modules\events\dto\event.dto.ts | 100% | 100% | 100% | 100% |
| src\modules\events\entities\event.entity.ts | 100% | 100% | 100% | 100% |
| src\modules\events\repositories\event.repository.ts | 100% | 100% | 100% | 100% |
| src\modules\events\services\event.service.ts | 97.26% | 92% | 100% | 100% |
| src\modules\users\controllers\user.controller.ts | 100% | 100% | 100% | 100% |
| src\modules\users\dto\user.dto.ts | 100% | 100% | 100% | 100% |
| src\modules\users\entities\user.entity.ts | 100% | 100% | 100% | 100% |
| src\modules\users\repositories\user.repository.ts | 100% | 100% | 100% | 100% |
| src\modules\users\services\user.service.ts | 100% | 100% | 100% | 100% |
| src\routes\auth.routes.ts | 100% | 100% | 100% | 100% |
| src\routes\booking.routes.ts | 100% | 100% | 100% | 100% |
| src\routes\event.routes.ts | 100% | 100% | 100% | 100% |
| src\routes\health.routes.ts | 91.66% | 50% | 100% | 91.66% |
| src\routes\user.routes.ts | 100% | 100% | 100% | 100% |
