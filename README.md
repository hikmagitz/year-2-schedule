# Class schedule

Schedule, exams, map and student guide for Medicine in English: Years I to VI (E11 to E65). Unofficial, made by students.

- `site/` is the whole website. There is no build step: open it with any small web server, for example `npx http-server site`.
- `site/data.js` holds the timetable, exams, holidays, fees and the group leader's dated tasks. Edit this file when the faculty publishes something new.
- `site/years.js` holds the same for Years I and III to VI, read from the timetables on the faculty website. Weeks written `w5-6` mean teaching weeks 5 to 6 (clinical practice).
- `site/map.js` is the street map (© OpenStreetMap contributors, Overture Maps Foundation, ODbL).
- `site/config.js` holds the public address and key of the database. They are not secret: the rules in `database.sql` decide who can read and write.
- `database.sql` creates the Supabase tables. Everyone can read class changes, exam changes, notices and settings. Only accounts listed in `schedule_leaders` (own class) and `schedule_admins` (every class) can write, or read tasks, names and absences.
- Several classes: each row in `schedule_classes` is a class with its own groups, leaders and schedule. Visitors only see classes with `live` true (now only Year II); an admin sees all, a leader also sees their own. The class question only appears when a person may see more than one class. Years I to VI have their timetables in the files above; other classes are filled in on the site by their leader.
- Accounts are optional. They only keep a person's group and choices in `schedule_users`, one private row each. `#me` is the personal dashboard behind the profile icon.
- `TT` in `site/data.js` is the class timetable of all four groups.
- Each push to `main` publishes the site (`.github/workflows/deploy.yml`, Settings > Pages > Source must be "GitHub Actions").
- The leader dashboard (`#leader`) has attendance for each class, lab and seminar. Names and absences can only be read by the leaders of that class.
- Weekly changes made on the site count from the week they are made in (`since`, `prev`); one-day changes can move a class to another day (`to`). Notes are `news` rows with a `day`, and sometimes an hour (`s`, `e`) or `weekly`.
- Students can take parts of a subject out of their own schedule and add classes they repeat. Both stay on their device, and in their own `schedule_users` row if they sign in.
- `settings` rows: `att` (is attendance taken, per class), `opt` (optional classes).
- `#admin` is for the accounts in `schedule_admins`: open every class, see the accounts, choose the leaders, delete an account. An admin looking at another class keeps their own class and group.
- A new school year starts on 21 September. The site then asks each person once if they moved up, repeat or finished, and shows "not here yet" instead of last year's timetable until `FIRST`, `LAST`, `DATES`, `HOL` and the timetables are updated for the new year (after 21 September, not before).
- The same night `schedule_nightly()` clears names, attendance, notices, tasks and changes, and ends leader access. Leaders can download the attendance list first. It also deletes accounts after 31 December of the year in which their Year VI ends, unless the person said they repeat.
- `site/lang.js` shows the site in French, Romanian and German. The rest of the code stays in English, and this file changes the text just before it is shown. A new English sentence needs one line there, or it stays in English. Course names, places, professors and anything a person typed (`data-u`) are not translated.
