# Class schedule

Schedule, exams, map and student guide for Medicine in English: Year I (E11 to E14), Year II (E21 to E24) and Year III (E31 to E35). Unofficial, made by students.

- `site/` is the whole website. There is no build step: open it with any small web server, for example `npx http-server site`.
- `site/data.js` holds the timetable, exams, holidays, fees and the group leader's dated tasks. Edit this file when the faculty publishes something new.
- `site/years.js` holds the same for Years I and III, read from the timetables on the faculty website.
- `site/map.js` is the street map (© OpenStreetMap contributors, Overture Maps Foundation, ODbL).
- `site/config.js` holds the public address and key of the database. They are not secret: the rules in `database.sql` decide who can read and write.
- `database.sql` creates the four Supabase tables. Everyone can read class changes, exam changes, notices and settings. Only accounts listed in `schedule_leaders` can write, or read tasks, names and absences.
- Several classes: each row in `schedule_classes` is a class with its own groups, leaders and schedule. The class question only appears when more than one class is live. Years I to III have their timetables in the files above; other classes are filled in on the site by their leader.
- Accounts are optional. They only keep a person's group and choices in `schedule_users`, one private row each. `#me` is the personal dashboard behind the profile icon.
- `TT` in `site/data.js` is the class timetable of all four groups.
- Each push to `main` publishes the site (`.github/workflows/deploy.yml`, Settings > Pages > Source must be "GitHub Actions").
- The leader dashboard (`#leader`) has attendance for each class, lab and seminar. Names and absences can only be read by the leaders of that class.
- Weekly changes made on the site count from the week they are made in (`since`, `prev`); one-day changes can move a class to another day (`to`). Notes are `news` rows with a `day`, and sometimes an hour (`s`, `e`) or `weekly`.
- Students can take parts of a subject out of their own schedule and add classes they repeat. Both stay on their device, and in their own `schedule_users` row if they sign in.
- `settings` rows: `att` (is attendance taken, per class), `opt` (optional classes).
