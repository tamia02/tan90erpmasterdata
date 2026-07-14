# Installing the Tan90 Master Data module

This folder is **not** a runnable Laravel application by itself — it is a
drop-in module (routes/controllers/models/services/policies/views/
migrations/seeder/tests) meant to be copied into an existing Laravel 11+ app.
It was built without a local PHP/Composer toolchain available, so none of it
has been executed yet. Follow this checklist in a real environment before
trusting it in production.

## 1. Copy files into your Laravel app

Copy each top-level folder here into the matching folder at your Laravel
app's root (`D:\tan90\erp-app` or wherever it lives):

```
app/            -> app/                 (Http, Models, Services, Policies, Jobs, Providers)
config/         -> config/
database/       -> database/
resources/      -> resources/
routes/         -> routes/
public/         -> public/
tests/          -> tests/
```

Nothing here overwrites `composer.json`, `bootstrap/app.php`, or any file
outside the `Tan90\MasterData` namespace / `tan90_*` table prefix.

## 2. Register the service provider

Laravel 11+ apps register providers in `bootstrap/providers.php`. Add:

```php
App\Providers\Tan90\MasterDataServiceProvider::class,
```

This one provider wires up the module's routes, views, migrations, config,
and policies — it was kept separate from your app's own
`AppServiceProvider`/`AuthServiceProvider` specifically so this module never
has to edit a file outside its own path list.

## 3. Link your User model to this module

Add the trait to `app/Models/User.php`:

```php
use App\Models\Tan90\MasterData\Concerns\HasTan90Profile;

class User extends Authenticatable
{
    use HasTan90Profile; // gives you $user->tan90Profile (role, plant/location scope, MFA status)
    // ...
}
```

This is the one required edit to a file outside the module's own paths —
called out explicitly per the Codex prompt's "don't touch unrelated files
unless required" rule, because Eloquent relationships can't be added any
other way.

Your app also needs a named `login` route (any Breeze/Jetstream/Fortify
starter kit already has one) since the module's routes require `auth`
middleware and redirect there when a guest hits them.

## 4. Install and migrate

```bash
composer dump-autoload
php artisan optimize:clear
php artisan migrate
php artisan db:seed --class=Database\\Seeders\\Tan90MasterDataSeeder
php artisan route:list | findstr master-data
```

The seeder creates 4 demo users (`admin@tan90.demo`, `masterdata@tan90.demo`,
`plant@tan90.demo`, `auditor@tan90.demo`, all password `demo123`) matching
the standalone demo's login pages, plus the Phase 1 organization/product/
vendor records from `assets/js/seed-data.js`.

## 5. Queue worker (for large CSV imports)

Imports over `CsvImportService::QUEUE_THRESHOLD` (200 valid rows) dispatch
`ProcessMasterDataImport` onto the default queue instead of running inline:

```bash
php artisan queue:work
```

If you don't run a worker, small imports (the common case) still work
synchronously — only large ones will sit in `result = queued` until a worker
picks them up.

## 6. Scheduler (for SLA breach checks)

`tan90:check-sla-breaches` is registered hourly from
`MasterDataServiceProvider::boot()` via the injected `Schedule` contract, so
no edit to your `routes/console.php` was needed - but it still needs your
app's scheduler to actually be running:

```bash
php artisan schedule:work   # dev
# or, in production, a single crontab entry:
# * * * * * cd /path-to-app && php artisan schedule:run >> /dev/null 2>&1
```

You can also run it directly to test: `php artisan tan90:check-sla-breaches`.

## 7. Run the tests

```bash
php artisan test --filter=Tan90MasterData
```

These were written against Laravel's standard `RefreshDatabase` + `Tests\TestCase`
conventions but have **not been executed** (no PHP runtime was available while
building this module — see the chat for why). Expect to fix a handful of
naming/wiring mismatches against your actual app on the first run — the shape
of each test (what it asserts and why) should still be correct.

## 8. Publish and build the frontend assets

```bash
php artisan vendor:publish --tag=tan90-master-data-assets
```

Or just make sure `public/tan90-master-data/css/app.css` and
`.../js/app.js` are served — they're static files ported from the demo, no
bundler required.
