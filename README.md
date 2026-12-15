# Content planner

A planner for a church communications and media team: content calendar, production board, who is serving each Sunday, ministry requests, and the team list. It is a static site with no build step.

## Run it

```
python3 -m http.server 8000
```

With `config.js` left blank it runs in trial mode, saving in one browser only.

## Share it with a team

1. Create a Supabase project, or choose one to use. Every table starts with `planner_`.
2. Run `supabase/schema.sql` once in the SQL editor.
3. Put the project URL and publishable key in `config.js`. Never put the secret key there.
4. Get the team code with `select code from planner_private.invite;`. Keep it out of this repo.
5. Open the site, choose "I'm new and have a team code", and create the first account. The first person in is the admin.

Supabase's built-in email service is limited, so for a team either turn off "Confirm email" in its sign-in settings or connect your own email provider. Without one, password resets won't reach the team. Joining needs the team code either way.

## Church calendars

Team > Planner settings chooses Ethiopian and Eritrean Orthodox, Western, both, or none. Dates are worked out for any year up to 2099. To add a feast, add a line to `GEEZ` or `FROM_FASIKA` in `church-dates.js`.

## Files

| File | What it does |
| --- | --- |
| `app.js` | Screens, forms and actions |
| `store.js` | Saving, in the browser or the shared database |
| `church-dates.js` | Feast days and seasons |
| `supabase/schema.sql` | Tables and access rules |
| `vendor/supabase.js` | supabase-js 2.120.1 |

Planning only: it doesn't publish to social media or send email or texts.
