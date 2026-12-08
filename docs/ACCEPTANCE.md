# CertPath — Acceptance Criteria

Each criterion has an ID, and every ID has an automated test named after it: `it('AC-3.4 …')` in Jest
(`frontend/tests/`), `test_ac_7_2_…` in pytest (`backend/tests/`). Two security criteria are pgTAP checks in
`supabase/tests/database/` (named below). Items under "Demo checklist" are checked by a human.

Run: `cd frontend && npm test` · `cd backend && .venv/Scripts/python.exe -m pytest` · `npx supabase test db`

---

## F1 Sign in and onboarding

**AC-1.1 Signing in with the right email and password opens the Schedule page**
- Given an account `student@email.com` exists
- When I sign in with its email and password
- Then the Schedule page opens
- Test: `components/auth/SignInPage.test.jsx`

**AC-1.2 A wrong password gives one message and never reveals whether the email exists**
- Given an account exists
- When I sign in with the wrong password
- Then I see "Email or password is incorrect.", the password field is cleared and focused, and my email stays
- Test: `components/auth/SignInPage.test.jsx`

**AC-1.3 Sign-in never sends me to another site**
- Given the sign-in page was opened with the return address `//evil.example.com`
- When I sign in
- Then I land on the Schedule page (`/`)
- Test: `components/auth/SignInPage.test.jsx`

**AC-1.4 A reset request gives the same reply whether or not the account exists**
- Given no account exists for `nobody@semo.edu`
- When I request a reset link for it
- Then I see "Check your inbox… If an account exists for…" and no error
- Test: `components/auth/SignInPage.test.jsx`

**AC-1.5 New passwords and names follow the length rules**
- Given I am creating an account
- When the password is 8 characters (`Abc123!?`), 7 characters, only spaces, or over 72 bytes, or the first name is 41 characters
- Then 8 characters is accepted; 7 characters, spaces-only, the 72+ byte password and the 41-character name are rejected
- Test: `features/auth/auth.test.js`

**AC-1.6 An old onboarding draft is dropped**
- Given my onboarding answers were saved on this device more than 7 days ago
- When the app reads the draft
- Then it is ignored (as are unknown fields and non-text values)
- Test: `features/onboarding/onboardingDraft.test.js`

**AC-1.7 A new password needs uppercase and lowercase letters, a number and a symbol**
- Given I am choosing a password (sign-up, reset or Settings)
- When it is `Password1`, `password1!`, `PASSWORD1!`, `Password!` or `Pa55word!`
- Then I see "Add a symbol (like ! or #).", "Add an uppercase letter.", "Add a lowercase letter." and "Add a number." for the first four, and `Pa55word!` is accepted. Only Supabase's own character groups count (A–Z, a–z, 0–9 and `!@#$%^&*()_+-=[]{};'\:"|<>?,./`~`), so the app and the server (`password_requirements = "lower_upper_letters_digits_symbols"`) always agree. Signing in never checks these rules, so older passwords still work
- Test: `features/auth/auth.test.js`

**AC-1.8 An eye button shows the password once I start typing**
- Given a password box is empty
- When I type into it
- Then an eye button appears; pressing it shows the password and pressing again hides it. Emptying the box removes the button and the next password starts hidden
- Tests: `components/auth/SignInPage.test.jsx`, `components/settings/SettingsSections.test.jsx`

---

## F2 Semesters

**AC-2.1 Add semester suggests the next term I don't have yet**
- Given today is 2026-12-02 and I have Fall 2026
- When I open Add semester
- Then it suggests Spring 2027
- Test: `features/schedule/semesterManager.test.js`

**AC-2.2 A second semester for the same term is caught**
- Given I have Fall 2026 (or a legacy semester named "fall 2026")
- When I pick Fall 2026 again
- Then it is reported as a duplicate ("You already have Fall 2026.")
- Test: `features/schedule/semesterManager.test.js`

**AC-2.3 A semester can only be linked to the SEMO term of the same season and year**
- Given SEMO's Spring 2027 term (Jan 19 – May 14)
- When it is checked against Fall 2026
- Then the link is rejected
- Test: `features/schedule/semesterManager.test.js`

**AC-2.4 The semester covering today is selected by default**
- Given I have Fall 2026 and Spring 2027, and today is in Fall 2026
- When the Schedule page opens
- Then Fall 2026 is selected
- Test: `features/schedule/semesterManager.test.js`

**AC-2.5 Deleting a semester says how many classes go with it**
- Given Spring 2027 has 2 planned classes
- When I choose Delete Spring 2027
- Then I see "Spring 2027 and its 2 planned classes will be deleted. This can't be undone."
- Test: `features/schedule/semesterManager.test.js`

**AC-2.6 The semester menu works from the keyboard**
- Given the semester menu is open on Spring 2027
- When I press ArrowDown, End, ArrowDown (wraps), ArrowUp, Home, then Enter
- Then focus moves accordingly and Enter selects Fall 2026, returning focus to the menu button
- Test: `components/semesters/SemesterSelector.test.jsx`

**AC-2.7 One student can't delete another student's semesters**
- Given student A has a semester
- When student B tries to delete it
- Then no rows are deleted
- Test (pgTAP): `student_plans_rls.test.sql`, assertion "B cannot delete A's semesters"

---

## F3 Manage semester courses (UC-1)

**AC-3.1 A valid class is saved**
- Given Fall 2026 is selected
- When I add `cs445` "Software Engineering", 3 credits, quick-fill MWF 9:00–9:50, location "  Dempster 101 "
- Then CS445 is saved to Fall 2026 with that meeting (location trimmed) and the form clears
- Test: `components/courses/AddClassModal.test.jsx`

**AC-3.2 Missing required fields are shown and nothing is saved**
- Given the form is empty
- When I press Add class
- Then I see "Course code is required", "Course title is required", "Select at least one meeting day" and "Start and end times are required", focus is on Course code, and nothing is saved
- Test: `components/courses/AddClassModal.test.jsx`

**AC-3.3 The course code must be 2 letters + 3 digits**
- Given I am adding a class
- When the code is `CS445`, `CS44`, `CS4450` or `C3445`
- Then `CS445` is accepted; the others show "Course code must be in format AA999 (e.g., CS445)"
- Tests: `features/schedule/courseValidator.test.js` (AC-3.3 / TC-02 to TC-05)

**AC-3.4 A duplicate code is rejected, whatever the letter case**
- Given CS445 is in Fall 2026
- When I add `cs445` to Fall 2026
- Then I see "This course already exists in this semester" and nothing is added
- Test: `features/schedule/semesterManager.test.js` (AC-3.4 / TC-06)

**AC-3.5 A meeting must end after it starts**
- Given a Wednesday meeting from 14:00
- When the end is 13:00
- Then I see "End time must be after start time"; after changing it to 15:15 the class saves
- Test: `components/courses/AddClassModal.test.jsx`

**AC-3.6 An online class needs no days or times**
- Given I turn on "No set time (online)"
- When I add the class without credits
- Then it is saved with no days, no times and no credits
- Test: `components/courses/AddClassModal.test.jsx`

**AC-3.7 Class dates put the class in the matching semester**
- Given Fall 2026 is selected and I have Spring 2027
- When I enter class dates Jan 19 – May 14, 2027
- Then the button reads "Add to Spring 2027", a note explains why, and the class is saved to Spring 2027
- Test: `components/courses/AddClassModal.test.jsx`

**AC-3.8 An edited class isn't counted against itself**
- Given CS445 (3 credits) and 17 other credits in Fall 2026
- When I save changes to CS445
- Then it saves (no duplicate error, and 20 credits is allowed)
- Test: `components/courses/AddClassModal.test.jsx`

**AC-3.9 A failed save keeps what I typed**
- Given saving fails with "Could not save the class. Try again."
- When I press Add class
- Then that message is shown, the fields keep their values, and the button is enabled again
- Test: `components/courses/AddClassModal.test.jsx`

**AC-3.10 One student can't edit another student's courses**
- Given student A has a planned course
- When student B tries to update it
- Then no rows change
- Test (pgTAP): `student_plans_rls.test.sql`, assertion "B cannot edit A's courses"

**AC-3.11 Removing a class asks first, then takes it off my schedule**
- Given CS 101 is in Spring 2027 and I open its details
- When I press Remove class, then Remove on "Remove CS 101?"
- Then CS 101 is deleted and leaves my list; Cancel removes nothing, and if the delete fails the class stays and the error is returned so the page can say "Couldn't remove CS 101"
- Tests: `components/courses/CourseDetails.test.jsx`, `hooks/usePlannedCourses.test.jsx`; pgTAP `student_plans_rls.test.sql` ("B cannot delete A's courses")

---

## F4 Weekly calendar

**AC-4.1 A class shows on its weekdays inside its date range, first and last day included**
- Given a Thursday class running Jan 21 – May 13, 2027
- When the calendar checks Jan 21 and May 13, 2027
- Then the class meets on both (the first and last day count)
- Test: `features/schedule/courseModel.test.js`

**AC-4.2 Overlapping classes sit side by side**
- Given two classes that overlap on the same day
- When the day is laid out
- Then each takes half the width, whichever starts first
- Test: `features/schedule/calendarLayout.test.js`

**AC-4.3 The week view starts on Sunday**
- Given any date
- When the week view jumps to it
- Then the first column is that week's Sunday
- Test: `features/schedule/calendarLayout.test.js`

**AC-4.4 A flex section shows only its class time**
- Given a section with a class time and an online (WEB) meeting
- When it is shown
- Then only the class time is listed
- Test: `features/schedule/courseModel.test.js`

**AC-4.5 A Today shortcut appears when today is off screen**
- Given I scrolled ahead past today
- When scrolling stops
- Then the shortcut offers "Today", pointing back
- Test: `features/schedule/calendarShortcut.test.js`

**AC-4.6 A small mouse jitter is a click, not a drag**
- Given I press on a class
- When the mouse moves less than 5 px (for example 4 px, or 2 px diagonally) before release
- Then it doesn't count as a drag, so the click goes through to the class
- Test: `hooks/useDragToScroll.test.js`

**AC-4.7 The pill leads back to my semester when I'm outside it**
- Given Spring 2027 is my only semester and today is December 5, 2026
- When I press Today (the calendar shows Nov 29 – Dec 5, and there are no semester buttons)
- Then the floating pill reads "Spring 2027 →" and glides back to the semester; inside the semester it offers Today again. When today falls inside the semester, Today is offered instead (it leads back too)
- Tests: `features/schedule/calendarShortcut.test.js`, `components/calendar/CalendarSemesterReturn.test.jsx`

**AC-4.8 Picking the selected semester again takes me back to it**
- Given Spring 2027 is selected and I scrolled or pressed Today away from it
- When I pick Spring 2027 again in the semester menu
- Then the calendar glides back to Spring 2027
- Tests: `components/calendar/CalendarSemesterReturn.test.jsx`, `components/semesters/SemesterSelector.test.jsx`

---

## F5 SEMO catalog search

**AC-5.1 The term's classes appear as soon as Search Catalog opens**
- Given Spring 2027 is linked to SEMO term 202720
- When I open Search Catalog
- Then the first page of sections appears as one card per section ("CS 155 01", title, "MWF, 9:00am - 9:50am", instructor), with no typing
- Test: `components/courses/CatalogSearch.test.jsx`

**AC-5.2 Scrolling to the end loads the next page**
- Given the first page is shown and more exist
- When the end of the list scrolls into view
- Then the next page loads by itself
- Test: `components/courses/CatalogSearch.test.jsx`

**AC-5.3 Typing two characters searches; clearing shows the full list again**
- Given the full list is shown
- When I type `c`, then `s`, then clear the box
- Then `c` keeps the list, `cs` shows "2 sections in 1 course", and clearing brings the full list back
- Test: `components/courses/CatalogSearch.test.jsx`

**AC-5.4 Meeting times read in short form**
- Given a meeting on Mon and Wed, 12:30–13:45
- When it is shown on a card
- Then it reads "MW, 12:30pm - 1:45pm"
- Test: `features/schedule/catalogDisplay.test.js`

**AC-5.5 A course already planned can't be added again**
- Given CS155 is in my semester
- When its sections are listed
- Then they show "In plan" instead of Add
- Test: `components/courses/CatalogSearch.test.jsx`

**AC-5.6 A page that fails keeps what's shown**
- Given the first page is shown
- When loading the next page fails
- Then I see "Couldn't load more classes." with Try again, and the cards stay
- Test: `components/courses/CatalogSearch.test.jsx`

**AC-5.7 A semester with no SEMO term says so**
- Given SEMO only has Spring 2027
- When I open Search Catalog for Fall 2026
- Then I see that SEMO's schedule doesn't include Fall 2026 yet (available: Spring 2027) and no Link button
- Test: `components/courses/CatalogSearch.test.jsx`

**AC-5.8 Imported meeting times are converted to 24-hour times**
- Given SEMO meeting text such as "9:30 am - 10:45 am"
- When the importer parses it
- Then it becomes 09:30–10:45
- Test: `test_meeting_parser.py::test_ac_5_8_time_range_formats`

**AC-5.9 Malformed meeting text stops the import**
- Given meeting text such as "9:30 - 10:45" (no am/pm)
- When the importer parses it
- Then it raises an error naming the value; nothing is guessed
- Test: `test_meeting_parser.py::test_ac_5_9_time_range_malformed_raises`

**AC-5.10 Course-code matches precede title-only matches**
- Given `CH` matches Chemistry course codes and also appears in a title such as "Flight Lab Scheduling"
- When I search the linked term
- Then all course-code matches appear before title-only matches, including across pages
- Test: `catalogService.test.js` and `catalog_search.test.sql`

**AC-5.11 A completed search returns the results list to the top**
- Given I have scrolled down the catalog list
- When a new search finishes loading
- Then the results list scrolls to the top so the first match is visible
- Test: `components/courses/CatalogSearch.test.jsx`

**AC-5.12 A WEB-only location is labeled Online**
- Given a section's only location is `WEB` (case-insensitive)
- When I open its details
- Then Room reads "Online"; physical room locations remain shown when present
- Test: `components/courses/CatalogSearch.test.jsx`

---

## F6 AI key settings

**AC-6.1 A key is saved trimmed for the chosen provider**
- Given I choose ChatGPT
- When I paste a key with spaces around it and press Save
- Then the trimmed key is sent, "Your ChatGPT key works and is saved." appears, and the field is cleared
- Test: `components/settings/AiSettingsPanel.test.jsx`

**AC-6.2 A rejected key gets a plain message and is never shown**
- Given the provider rejects the key
- When I press Save
- Then I see "That key didn't work. Check it was copied in full, or create a new one." and the key never appears as text
- Test: `components/settings/AiSettingsPanel.test.jsx`

**AC-6.3 A saved key shows only its last characters**
- Given a Claude key is saved
- When I open Settings > AI assistant
- Then I see "Saved key ending in ••7Q2x" and the check date; Replace opens an empty field
- Test: `components/settings/AiSettingsPanel.test.jsx`

**AC-6.4 The server tests and encrypts the key and returns only a hint**
- Given a valid key
- When it is saved through the API
- Then it is stored encrypted and the response contains only the hint, never the key
- Test: `test_api_ai_key.py::test_ac_6_4_save_tests_encrypts_and_returns_the_hint_only`

**AC-6.5 The key API needs a signed-in student**
- Given no session token
- When the key endpoints are called
- Then they answer 401
- Test: `test_api_ai_key.py::test_ac_6_5_failure_requires_a_signed_in_student`

**AC-6.6 Saving is limited to 5 times a minute**
- Given I saved 5 times in the last minute
- When I save again
- Then the API answers 429 "too_many_requests"
- Test: `test_api_ai_key.py::test_ac_6_6_failure_rate_limited_after_five_saves_a_minute`

**AC-6.7 Removing a key asks first**
- Given a Claude key is saved
- When I press Remove key
- Then "Remove your Claude key?" asks first, and the key is removed only after I confirm
- Test: `components/settings/AiSettingsPanel.test.jsx`

---

## F7 Certification recommendations (UC-2)

**AC-7.1 New courses are researched with my own key**
- Given I have a saved key and courses that were never researched
- When recommendations are refreshed
- Then those courses are researched with my key and saved for me
- Test: `test_api_recommendations.py::test_ac_7_1_refresh_researches_unresearched_courses_with_the_students_key`

**AC-7.2 At most 8 courses are researched per refresh**
- Given 12 courses need research
- When recommendations are refreshed
- Then 8 are planned now (the rest on a later refresh)
- Test: `test_research_service.py::test_ac_7_2_edge_case_at_most_eight_per_refresh`

**AC-7.3 More than 3 paid lookups wait for my OK**
- Given 10 new courses need paid lookups
- When recommendations are refreshed
- Then nothing is looked up and all 10 need confirmation; after I agree, 8 are queued and the other 2 follow on the next visit without asking again
- Test: `test_api_recommendations.py::test_ac_7_3_more_than_three_new_courses_wait_for_the_students_ok`

**AC-7.4 A key problem stops the batch**
- Given my key is invalid or out of credit
- When research runs
- Then the remaining courses are not tried
- Test: `test_research_service.py::test_ac_7_4_failure_a_key_problem_stops_the_batch`

**AC-7.5 Only links the web search returned are kept**
- Given the AI's answer cites a URL the search never returned
- When the result is cleaned
- Then that URL is dropped
- Test: `test_research_validation.py::test_ac_7_5_failure_urls_the_search_never_returned_are_dropped`

**AC-7.6 Each certification card shows its courses and progress**
- Given research results for planned and taken courses
- When the cards are built
- Then each card lists planned (with semester), taken and not-yet courses and "N of M" progress
- Test: `features/certifications/buildCertificationCards.test.js`

**AC-7.7 A course both planned and taken counts once, as taken**
- Given CS155 is planned and marked "I've taken this"
- When the cards are built
- Then CS155 appears once, as taken
- Test: `features/certifications/buildCertificationCards.test.js`

**AC-7.8 Removing a class drops its research**
- Given research exists for a course I no longer have
- When the cards are built
- Then that course's research isn't used
- Test: `features/certifications/buildCertificationCards.test.js`

**AC-7.9 Opting out of sharing keeps everything private**
- Given I haven't opted in to shared results
- When a catalog course is researched
- Then nothing is read from or added to the shared pool
- Test: `test_api_recommendations.py::test_ac_7_9_failure_opted_out_students_neither_use_nor_add_to_the_shared_pool`

**AC-7.10 Shared results are copied for free when I opt in**
- Given I opted in and another student's research exists for a catalog course
- When recommendations are refreshed
- Then the course is filled in for free, and new catalog results are shared
- Test: `test_api_recommendations.py::test_ac_7_10_shared_research_is_copied_for_free_and_new_catalog_results_are_shared`

---

## F8 Credit-hour limits (Should)

**AC-8.1 A fall semester can't go above 20 credit hours (TC-07)**
- Given Fall 2026 has 18 credit hours
- When I add a 3-credit class
- Then it is refused: "This would bring Fall 2026 to 21 credit hours. SEMO allows at most 20 in a fall or spring semester"
- Test: `features/schedule/creditLoad.test.js` (AC-8.1 / TC-07)

**AC-8.2 19–20 credit hours is allowed with an advisor note**
- Given Fall 2026 has 18 credit hours
- When I add a 2-credit class
- Then it is accepted; the form notes "More than 18 credit hours needs advisor approval at SEMO"
- Test: `features/schedule/creditLoad.test.js`

**AC-8.3 Summer allows 9 normally and at most 13**
- Given a summer semester
- When the load would be 10–13, or 14
- Then 10–13 needs approval (allowed); 14 is refused
- Test: `features/schedule/creditLoad.test.js`

**AC-8.4 Exactly 20 is allowed, and a class without credits always is**
- Given Fall 2026 has 18 (or already 22) credit hours
- When I add a 2-credit class (or one with no credits)
- Then both are accepted
- Test: `features/schedule/creditLoad.test.js`

**AC-8.5 A semester without a season has no limit**
- Given a custom semester "My plan" with 30 credits
- When I add 3 more
- Then there is no limit
- Test: `features/schedule/creditLoad.test.js`

**AC-8.6 The catalog refuses an over-limit section without saving it**
- Given Spring 2027 has 18 credit hours
- When I press Add on a 3-credit section
- Then the card shows the refusal and nothing is saved
- Test: `components/courses/CatalogSearch.test.jsx`

**AC-8.7 The limit of the semester the class moves into applies**
- Given Fall 2026 has 3 credits and Spring 2027 has 20
- When I add a 3-credit class dated in Spring
- Then it is refused for Spring 2027 (23 credit hours)
- Test: `components/courses/AddClassModal.test.jsx`

**AC-8.8 An eighth course is accepted (the old 7-course rule is gone)**
- Given Fall 2026 has seven 2-credit courses
- When I add a 3-credit eighth course
- Then it is accepted (17 credit hours)
- Test: `features/schedule/creditLoad.test.js`

---

## F9 Schedule conflicts (Should)

**AC-9.1 Two classes at the same time on the same day conflict**
- Given two courses meeting at overlapping times on Monday
- When conflicts are checked
- Then the pair is reported with Monday
- Test: `features/schedule/scheduleStats.test.js`

**AC-9.2 Back-to-back classes don't conflict**
- Given one class ends at 9:50 and the next starts at 9:50
- When conflicts are checked
- Then no conflict is reported (nor for the same time on different days)
- Test: `features/schedule/scheduleStats.test.js`

**AC-9.3 A shared weekday outside both date ranges isn't a conflict**
- Given two Monday classes whose date ranges never overlap on a Monday
- When conflicts are checked
- Then no conflict is reported
- Test: `features/schedule/scheduleStats.test.js`

**AC-9.4 Meetings of the same course never conflict**
- Given a course whose lecture and lab overlap
- When conflicts are checked
- Then nothing is reported
- Test: `features/schedule/scheduleStats.test.js`

**AC-9.5 The catalog warns about an overlap but still lets me add**
- Given MA101 meets Monday 9:30–10:20
- When CS155 MWF 9:00–9:50 is listed
- Then its card says "Overlaps MA 101 (Mon)" and the button reads "Add anyway"
- Test: `components/courses/CatalogSearch.test.jsx`

---

## F10 Certification chat (Should)

**AC-10.1 The chat answers with my key and knows my courses**
- Given a saved key and planned courses
- When I ask a question
- Then the answer comes from my provider, and the prompt includes my course codes and titles
- Test: `test_api_chat.py::test_ac_10_1_chat_answers_with_the_students_key_and_course_context`

**AC-10.2 No personal data goes to the AI**
- Given any chat request
- When the prompt is built
- Then it contains no email, user id or key
- Test: `test_api_chat.py::test_ac_10_2_system_prompt_has_no_personal_data`

**AC-10.3 Only the last 12 turns are sent**
- Given a conversation longer than 12 turns
- When I ask again
- Then only the last 12 turns are sent, starting with mine
- Test: `test_api_chat.py::test_ac_10_3_edge_case_only_the_last_12_turns_are_sent_starting_with_the_student`

**AC-10.4 No key (or an unreadable key) means no chat**
- Given I have no usable key
- When I send a message
- Then the API answers 409
- Test: `test_api_chat.py::test_ac_10_4_failure_no_key_or_unreadable_key_is_409`

**AC-10.5 The chat is rate limited**
- Given I sent 20 messages in the last minute
- When I send another
- Then the API answers 429
- Test: `test_api_chat.py::test_ac_10_5_failure_chat_is_rate_limited`

---

## F11 Semester summary and greetings (Should)

**AC-11.1 Online courses count toward credits and classes, not hours**
- Given a 3-credit online course and a 1-credit course with no meetings
- When the summary is calculated
- Then credits and class count include them; hours per week don't
- Test: `features/schedule/scheduleStats.test.js`

**AC-11.2 "Next up" skips classes that already started**
- Given a class that started, or starts this exact minute
- When the next class is picked
- Then it is skipped for the next one later today
- Test: `features/schedule/scheduleStats.test.js`

**AC-11.3 A class within 30 minutes triggers the class-soon greeting**
- Given a class starts within 30 minutes
- When the greeting situation is detected
- Then "class soon" applies (31+ minutes away does not)
- Test: `features/greeting/pickGreeting.test.js`

**AC-11.4 A class starting soon beats a conflict**
- Given both a class starting soon and a conflict
- When the live greeting is picked
- Then the class-soon line is used
- Test: `features/greeting/pickGreeting.test.js`

**AC-11.5 The same greeting never shows twice in a row**
- Given a greeting was just shown
- When the next session picks one
- Then it is a different line
- Test: `features/greeting/pickGreeting.test.js`

---

## F12 Settings (Should)

**AC-12.1 Profile changes are saved to my account**
- Given my profile says "Ada"
- When I change the first name to "Grace" and press Save profile
- Then the profile is saved, the app uses the new name, and I see "Profile saved."
- Test: `components/settings/SettingsSections.test.jsx`

**AC-12.2 I can change my password after it's checked**
- Given I sign in with email and password
- When I enter "short", then "longenough", then two passwords that differ, then a valid matching pair
- Then I see "Use at least 8 characters.", then "Add an uppercase letter, a number and a symbol (like ! or #).", then "Passwords don't match.", and finally "Password updated." with the fields cleared
- Test: `components/settings/SettingsSections.test.jsx`

**AC-12.3 Only email accounts can change a password here**
- Given my account uses Google (or email)
- When the Account section is built
- Then a Google-only account gets no password form; an email account does
- Test: `features/settings/settings.test.js`

**AC-12.4 Calendar options are saved on this device**
- Given "Show the full day" is off and "Highlight conflicts" is on
- When I switch both
- Then the choices are saved on this device and the Schedule page uses them the next time it opens
- Test: `components/settings/SettingsSections.test.jsx`

**AC-12.5 Light or Dark overrides the device; System follows it**
- Given my device is in light mode
- When I choose Dark (or my device is dark and I choose Light)
- Then the chosen theme shows; with System the device decides
- Test: `features/settings/settings.test.js`

**AC-12.6 Deleting an account needs the word DELETE**
- Given I opened Delete account
- When I type "DELET", "delete my account", or " delete "
- Then only " delete " (any case, spaces ignored) enables the Delete button
- Test: `features/settings/settings.test.js`

**AC-12.7 Deleting removes only my own account**
- Given I'm signed in
- When the delete request reaches the API
- Then only the account belonging to my verified token is deleted (answer 204)
- Test: `test_api_account.py::test_ac_12_7_delete_account_deletes_only_the_signed_in_student`

**AC-12.8 Without a secret key on the server, nothing is deleted**
- Given the server has no `SUPABASE_SECRET_KEY`
- When I ask to delete my account
- Then the API answers 503 "account_deletion_unavailable"
- Test: `test_api_account.py::test_ac_12_8_delete_account_without_a_secret_key_is_503`

**AC-12.9 After deleting, this device is signed out; a failure keeps me signed in**
- Given I typed DELETE
- When the deletion succeeds (or fails)
- Then I'm signed out on this device and see Welcome (or I see why, "nothing was deleted", and stay signed in)
- Test: `components/settings/SettingsSections.test.jsx`

**AC-12.10 Certifications' AI settings link lands on the AI assistant section with a way back**
- Given I'm on Certifications
- When I open AI settings
- Then Settings opens with focus on "AI assistant" and a "Back to Certifications" link
- Test: `components/settings/SettingsPage.test.jsx`

**AC-12.11 The avatar menu opens Settings**
- Given the avatar menu is open
- When I choose Profile
- Then Settings opens at the Profile section (and Settings is no longer marked "Soon")
- Test: `components/settings/SettingsPage.test.jsx`

**AC-12.12 The section list highlights the section being read**
- Given the Settings page, where only the cards scroll (the title and section list stay put)
- When I scroll the cards so the Calendar card reaches the top (or to the very bottom)
- Then "Calendar" is bold in the section list (at the bottom: "Delete account", unless I just picked another section)
- Test: `features/settings/settings.test.js`

**AC-12.13 About links to the open-source repository**
- Given I open Settings > About CertPath
- When I look for a way to contribute
- Then "View CertPath on GitHub" links to https://github.com/Hboahen42/certpath, opens in a new tab (with `noopener noreferrer`) and says so to screen readers, next to a note inviting bug reports, pull requests and forks (MIT license)
- Test: `components/settings/SettingsPage.test.jsx`

---

## Demo checklist (human-checked)

- [ ] UC-1 end to end in the browser: sign in → pick Fall 2026 → add a class manually → see it on the calendar → edit → remove
- [ ] UC-1 boundary: with 18 credit hours, adding a 3-credit class is refused on the Credits field (AC-8.1)
- [ ] UC-2 end to end: with a saved key, Certifications shows cards for my courses, each with its supporting courses and "Why this certification?"
- [ ] UC-2 alternative flow: with no matching certification, the page says "No computer certifications matched yet"
- [ ] Without a key, Certifications shows only "Get certification recommendations"
- [ ] Search Catalog opens with classes listed, scrolls smoothly (only the cards scroll), and loads more at the end
- [ ] Error messages appear next to the field or card that caused them, in plain words
- [ ] Everything works on a phone-sized window (no horizontal scrolling)
- [ ] Settings: only the cards scroll (title and section list stay put), the section list follows the scroll, and switching to Dark changes the whole app at once with no blank screen, survives a reload, and System follows the device again
- [ ] Delete account works end to end on a throwaway account (needs `SUPABASE_SECRET_KEY` on the backend)
- [ ] A teammate who didn't write the code can explain how the credit-hour limit and the recommendation progress are calculated
