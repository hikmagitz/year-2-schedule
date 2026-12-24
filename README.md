# Year II class schedule

Schedule, exams, map and student guide for Year II, Medicine in English, groups E21 to E24. Unofficial, made by students.

- `site/` is the whole website. There is no build step: open it with any small web server, for example `npx http-server site`.
- `site/data.js` holds the timetable, exams, holidays, fees and the group leader's dated tasks. Edit this file when the faculty publishes something new.
- `site/map.js` is the street map (© OpenStreetMap contributors, Overture Maps Foundation, ODbL).
- `site/config.js` holds the public address and key of the database. They are not secret: the rules in `database.sql` decide who can read and write.
- `database.sql` creates the three Supabase tables. Everyone can read class changes, exam changes, notices and settings. Only accounts listed in `schedule_leaders` can write, or read tasks, names and absences.
- Accounts are optional. They only keep a person's group and choices in `schedule_users`, one private row each.
- `TT_UNI` in `site/data.js` is the university timetable, `TT_CLASS` is the class file of E21 and E23. `TT_DEFAULT` picks one, and the leader can switch on the site.
- Each push to `main` publishes the site (`.github/workflows/deploy.yml`, Settings > Pages > Source must be "GitHub Actions").
