<p align="center">
  <a href="https://www.linkedin.com/in/salma-ahmad-/"><img src="docs/images/banner.png" width="100%" alt="SOACUT. Finds the way in that your own ISO 27001 records leave open. A project by Senx0, on LinkedIn at linkedin.com/in/salma-ahmad-."></a>
</p>

<h1 align="center">Your SoA says 100%. Can an attacker still get in?</h1>

<p align="center">
  <b>S</b>tatement <b>O</b>f <b>A</b>pplicability: <b>C</b>ontrols <b>U</b>nder <b>T</b>est
</p>

<p align="center">
  <b>SOACUT tests whether a Statement of Applicability is telling the truth.</b><br>
  It reads the records you already keep for ISO/IEC 27001, walks in the way an attacker would, and shows the path that is still open, the records that opened it, and the fewest changes that cut it.
</p>

<p align="center">
  A project by <a href="https://github.com/Senx0"><b>Senx0</b></a> · <a href="https://www.linkedin.com/in/salma-ahmad-/"><b>LinkedIn</b></a> · <a href="README.ar.md"><b>العربية</b></a>
</p>

<h2 align="center">SOACUT has a website. Open it and use it now</h2>

<h3 align="center"><a href="https://senx0.github.io/soacut/?lang=en">https://senx0.github.io/soacut</a></h3>

<p align="center">
  This link opens SOACUT itself in your browser: the whole tool, not a page about it.<br>
  It is free, with nothing to install and no account, and your records never leave your browser.
</p>

<p align="center">
  <a href="https://senx0.github.io/soacut/?lang=en"><img src="docs/images/website-en.png" width="100%" alt="The website in a browser, at senx0.github.io/soacut. It shows the logo, the six letters of the name with the word that each one stands for, one sentence on what the tool does, and two buttons, Test your company and See an example."></a>
</p>

| On the website | What you get there |
|---|---|
| **[See an example](https://senx0.github.io/soacut/?lang=en#/example)** | The finished result of a fictional company: what an attacker can reach, by which way, and what closes it |
| **[Test your company](https://senx0.github.io/soacut/?lang=en#/company)** | Your own result. Start from a ready-made company like yours, or attach your Excel or Word file |
| **[Follow the guide](https://senx0.github.io/soacut/?lang=en#/guide)** | How to build an ISMS in 15 steps, each with the file that it fills |

<h2 align="center">It also opens on your own computer</h2>

<p align="center">
  The same tool, with the same answers, as a menu in a terminal window. On Windows a double click opens it, and the arrow keys and Enter do the rest. <a href="#quick-start"><b>Install it in three steps</b></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/demo-still.png">
    <img src="docs/images/demo.png" width="100%" alt="The terminal menu, step by step: the first page with its three steps, then the example with its four targets, then the open path to the payroll system through three controls that are all marked implemented, then the three changes that would each cut it, then what the first change does to every target.">
  </picture>
</p>

<p align="center">
  <a href="https://senx0.github.io/soacut/?lang=en"><b>Open the website</b></a> ·
  <a href="#quick-start"><b>Quick start</b></a> ·
  <a href="#the-terminal-menu">Terminal menu</a> ·
  <a href="#the-website">Website</a> ·
  <a href="#every-command">Commands</a> ·
  <a href="#your-own-company">Your own company</a><br>
  <a href="#how-it-decides">How it decides</a> ·
  <a href="#in-pull-requests">Pull requests</a> ·
  <a href="#what-leaves-your-computer">Privacy</a> ·
  <a href="#what-it-does-not-do">Limits</a> ·
  <a href="#questions">Questions</a> ·
  <a href="#licence">Licence</a> ·
  <a href="README.ar.md">العربية</a>
</p>

**No scanner, no agent, no account, no AI.** Your records go in, as one Excel file if you like, one answer comes out, and nothing leaves your computer. The same files and the same date always give the same answer. There is a menu for the terminal, a website, plain commands for scripts, and a check for pull requests, in English and in Arabic, all running on one engine.

## The problem, in one story

Baydar Retail is a fictional company, and its paperwork is perfect. Its Statement of Applicability (SoA), the table where a company says which security controls it has in place, lists 91 applicable controls and marks all 91 as implemented. That is 100%.

Then somebody steals one contractor's password.

| The attacker moves | The control in the way | The SoA says | The other records say |
|---|---|---|---|
| **Internet → Contractor VPN**<br>signing in with the stolen account | A.8.5 Secure authentication | ✅&nbsp;Implemented | The contractor VPN is excepted from it until 2027-03-31 (`EX-01`) |
| **Contractor VPN → Legacy server**<br>direct access inside the network | A.8.22 Network segregation | ✅&nbsp;Implemented | The legacy server is excepted from it until 2027-06-30 (`EX-02`) |
| **Legacy server → Payroll system**<br>the account that exports working hours | A.8.3 Access restriction | ✅&nbsp;Implemented | Its scope does not include payroll |

Three green ticks, and the way to payroll is open from end to end.

Nobody lied. Two people approved two exceptions that each made sense, and one scope was written a little too narrow. Nobody ever saw the three side by side, and no percentage will show them that way: it counts controls one at a time, and an attacker does not.

**SOACUT puts them side by side.**

![The results page of the website. It says: the SoA says 100% implemented, the path is open to 2 targets. Beside the list of targets, a line runs from the internet to the payroll system through a gap in each of three green walls, and each gap is labelled with its reason.](docs/images/results-en.png)

Every wall is a control that the SoA calls implemented. The gap in it is the reason it does not count, and the line is the way in.

| The same company, counted both ways | |
|:--|--:|
| Applicable controls that the SoA marks as implemented | **91 of 91** |
| Places where the records say a control protects a way in | **20** |
| ... and the control holds today | **13** |
| ... and nothing proves that it holds | **1** |
| ... and it does not hold | **6** |
| Targets with an open path to them | **2 of 4** |
| Changes that close every target | **2** |

<details>
<summary><b>New to these words? One sentence each</b></summary>

<br>

| Word | Meaning |
|---|---|
| **SoA** | Statement of Applicability: a table of every security control and whether it is implemented. |
| **Control** | Something that protects assets, such as an identity check. |
| **Asset** | Any system, device, or database the company has. |
| **Target** | An important asset the company does not want an attacker to reach. |
| **Exception** | A temporary approval for a control not to apply to an asset. |
| **Evidence** | Proof that a control works. It has an end date. |
| **Open** | There is a path to the target where no control holds. |
| **Unproven** | It may be closed, but no valid evidence shows it. |
| **Closed** | At least one control holds on every recorded path. |

</details>

## What you get

For each of the assets that matter most to you, three answers:

1. **Is there a path to it?** Open, unproven, or closed.
2. **Where does it run?** Step by step, with the record that opened each gap, its file, and its line.
3. **What cuts it?** The fewest changes that close it. Try each one before you do any work, and see what else it improves.

| If you | Use it to |
|---|---|
| run an ISMS, an information security management system | find the record that opens a path before an auditor or an attacker does, and know which change to make first |
| are asked to approve an exception | see what it opens before you sign it |
| audit | take your samples from the paths that are open, not at random |
| are learning ISO 27001 | take apart the complete ISMS of a fictional company, follow a guide of 15 steps, and start your own from a ready-made template |

## Quick start

**With nothing to install:** open the [website](https://senx0.github.io/soacut/?lang=en) and press **Test your company**. You can [fill in or attach your records](#give-it-your-company) there, and they never leave your browser.

**On your own computer,** SOACUT opens in a terminal window with a menu in it. There is no command to type: every page tells you what you can do.

1. Install [Node.js](https://nodejs.org/en/download), version 22.12 or newer. It is free. Open the file you downloaded, and press **Next** until it is done.
2. [Download SOACUT](https://github.com/Senx0/soacut/archive/refs/heads/main.zip) and unpack it: right-click the ZIP file, then choose **Extract All**.
3. In the new folder, double-click **SOACUT**. If Windows asks first, choose **Run**, or **More info** and then **Run anyway**.

On a Mac or on Linux, open a terminal in that folder and run `npm start` instead of step 3.

The first start takes a minute or two, because it downloads the parts it is built from. After that it opens at once, with or without the internet. There is no account, no database, and no key.

Now choose what fits you:

| You have | Choose |
|---|---|
| no file yet | **Test your company**, then **No, give me one to fill in**. An Excel file for a company like yours appears on your desktop. Change what differs and save it, and the result shows up by itself. |
| records in Excel, Word, or CSV | **Test your company**, then **Yes, I have a file or a folder**. Or drag the file, or its whole folder, into the window. |
| five minutes to look around | **See an example**, then **Payroll system**, and you are looking at the story above. |

### With Git and with commands

```sh
git clone https://github.com/Senx0/soacut.git
cd soacut
npm start
```

**Make `soacut` a command** that works in every folder. Once, inside the project, after the first start:

```sh
npm link -w @soacut/cli
```

The examples below use it. If you would rather not link anything, `node packages/cli/dist/soacut.mjs` does exactly the same from the project folder.

| You want | Run |
|---|---|
| the menu | a double click on **SOACUT**, or `npm start`, or `soacut` |
| the menu, on your own file | `soacut company.xlsx`, or drop the file on **SOACUT** |
| the website, on the fictional company | `npm run dev`, then open <http://localhost:5173/?lang=en> |
| the website, on your own files | `soacut ui company.xlsx` |
| one answer from one command | `soacut check examples/baydar` |
| a check on every pull request | [the GitHub action](#in-pull-requests) |

The website runs until you press <kbd>Ctrl</kbd>+<kbd>C</kbd>.

<details>
<summary><b>Update it, or remove it</b></summary>

<br>

Update to the latest version: download the ZIP file again, or run `git pull`. Then open SOACUT with a double click or with `npm start`, and it gets the new version ready by itself.

Remove it completely: run the line below, then delete the project folder and the settings folder (`~/.config/soacut`, or `%APPDATA%\soacut` on Windows).

```sh
npm unlink -g @soacut/cli
```

</details>

## The terminal menu

Double-click **SOACUT**, or run `npm start`, or `soacut` alone. The arrow keys and Enter do everything, so there is nothing to memorise.

![The first page of the terminal menu: the SOACUT wordmark, three numbered steps from an Excel file to the result, and five choices from Test your company to Quit.](docs/images/terminal-en.png)

| Choose | And you get |
|---|---|
| **Test your company** | Your own result, from a file or a folder that you have, or from a ready Excel file that it makes for you. From then on the first choice is **Open your company** |
| **See an example** | The full result of the fictional company |
| **How to use it** | The idea, what the three words of a result mean, and the keys, on one page |

### It reads the files you have

| You give it | What it does with it |
|---|---|
| Excel (`.xlsx`, `.xlsm`), Word (`.docx`), CSV, or TSV | Finds the tables of the records by their column headings, in English or in Arabic. Sheets and columns can be in any order, in one file or in several |
| JSON or YAML | Reads the seven files, apart or all in one |
| A whole folder, or a ZIP file | Takes every file of the company in it, and says so when something was left out. With several companies in it, it asks which one |

- **If something is wrong in the file,** the page names the sheet and the row, and says what to write there. Fix it in Excel and save it, and the page reads it again by itself. You do not have to close Excel.
- **If the file cannot be read at all,** the page says why, such as a password or an old format, and what to do about it.
- **A date that can be read in two ways,** such as `01/02/2027`, is never guessed. Another date in the same file settles it, or the page asks you to write it out.

### What the result answers

| Choose | And it answers |
|---|---|
| **any target** | How does an attacker reach it? Then **How to close this path**: the fewest changes, what each of them would do, and what to write in your file once it is done, cell by cell. |
| **Close every target at once** | Which are the fewest changes that close all of them? |
| **Records that need attention** | Which risk scores do not match the paths, and which dates ran out or are about to? |
| **Save the report** | A Word file on your desktop, to share. |
| **More tools** | **Try an exception:** what would it open, and which control could stand in for it? **Timeline:** which end date changes something in the next 90, 180, or 365 days? **Open the website:** the same company, in your browser. |

| Key | What it does |
|---|---|
| <kbd>↑</kbd> <kbd>↓</kbd> | move |
| <kbd>Enter</kbd> | choose |
| <kbd>Esc</kbd> | go back one page |
| any letter or number | filter a long list, such as the controls |
| <kbd>Ctrl</kbd>+<kbd>C</kbd> | leave, from anywhere. <kbd>Q</kbd> does the same, except in a list that you filter by typing |

- It reads your file again on every page and every time you save it, so you can work on it in Excel while the menu is open. It never writes to it. A ready file or a report is always a new file.
- It fits a window of 80 by 24, follows the window when you resize it, and works with all colours, 256, 16, or none (`NO_COLOR`).
- It asks for your language the first time and remembers it. Arabic letters are joined and run from right to left, even in terminals that cannot do that by themselves.

## The website

It is [online](https://senx0.github.io/soacut/?lang=en), with nothing to install. The same site also runs on your own computer:

```sh
npm run dev              # the fictional company
soacut ui company.xlsx   # your own files, on this computer only
```

It opens in Arabic the first time. Press **English** at the top, and it remembers.

| Page | What it is for |
|---|---|
| **Home** | What the name means, what the tool does, one example, and where to start |
| **Example** | The finished result of the fictional company, to see what you will get |
| **Your company** | Your own data, and your own result |
| **ISMS guide** | How to build an ISMS in 15 steps, each with the file it fills |

### Give it your company

![The page that starts your own company: make your files on the site, attach files, download a template, or download the example report.](docs/images/company-en.png)

| If you have | Do this |
|---|---|
| no files yet | **Make your files here.** Pick what is closest to you: an online store, a clinic, an office, a software company, or a school. It comes with its usual systems, the ways between them, and all 93 controls of Annex A. Change what differs. |
| records in Excel or Word | **Attach your files.** Excel, Word, CSV, JSON, YAML, a whole folder, or one zip. If something is wrong, the page names the sheet and the row, and offers to fix it with you there. |
| someone else who fills them in | **Download a template.** The ready-made companies, the full fictional one, or an empty one, each in all five formats and in both languages. The Excel file has a page of instructions and a list to choose from wherever there is a choice. |

Filling in takes seven steps, one for each file. The cells offer the assets and controls that you already have, so there is no code to remember. The bar at the end counts the cells that are left, and once there are none it shows the result, which follows every change.

![The third step of filling in a company: a connection from the internet to the store website, chosen from lists, with the control that stops it. A bar at the end says: the result now, open 3.](docs/images/data-en.png)

What you write is kept through a refresh and gone when you close the tab, so **save the files** before you leave. Every format that the site saves can be attached again another day.

### Read the result

The example and your own company have the same pages. **Results** is the picture under [the story of Baydar Retail](#the-problem-in-one-story). It goes on with the plan that closes every target, and with the risk scores that do not match the records.

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/map-en.png" alt="The map page: every asset is a box, every way in is an arrow, and the open paths are drawn in orange from the internet to the payroll system and to the code repository."><br><b>Map.</b> How everything connects, and where the open path runs. Start from any asset to ask: if this one is breached, what comes next?</td>
    <td width="50%" valign="top"><img src="docs/images/try-en.png" alt="The try exception page: monitoring is excepted on the backups, the verdict says that this exception opens the path to backups, and privileged access is offered as a substitute."><br><b>Try exception.</b> The verdict on an exception before anyone signs it, and the controls that could stand in for it.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/timeline-en.png" alt="The timeline page: four bars over 180 days. Backups turn from closed to unproven on 2027-05-01."><br><b>Timeline.</b> What every end date does to your targets if nothing is renewed.</td>
    <td width="50%" valign="top"><img src="docs/images/records-en.png" alt="The records page, on the exceptions: each one with its control, its assets, its dates, whether it is still in force, and the file and line it comes from."><br><b>Records.</b> All seven files as tables you can search, each record with its file and line.</td>
  </tr>
</table>

- **Press any wall** to read the five questions behind it, and the file and line that decided it. **Press any box** on the map for its asset.
- **Take it with you.** The report comes as a Word file, as PDF, or as Markdown. Any page can be printed too: each one comes out tidy on A4.
- **Edit and come back.** Under `soacut ui`, the page picks up your changes by itself when you return to it.
- **Share a view of the example as a link.** The address keeps the page, the target, and the date. It never holds your data or what you tried.
- **Reach all of it from the keyboard.** A status is always a word, a shape, and a colour, never a colour alone.
- **Host it anywhere.** After `npm run build`, `packages/web/dist` is a folder of static files with no server behind it.

## Before you approve an exception

This is the question to ask before the signature, not after the incident. Somebody wants the backups left out of monitoring for 90 days:

```console
$ soacut try examples/baydar --exception A.8.16@backups
WORSE  Backups: CLOSED -> OPEN
    A.8.16 Monitoring: Backups is excepted by TRIAL-1 until 2027-04-15
No change: Code repository, Payroll system, Customer data
```

It was the last control holding that path. Name a control that stands in for it, and SOACUT puts the substitute through the same five questions instead of taking your word for it:

```console
$ soacut try examples/baydar --exception A.8.16@backups:A.8.2
Nothing changes for any target
```

It works the other way round as well. Ask what a fix is worth before you pay for it:

```console
$ soacut try examples/baydar --fix A.8.5@vpn-contractors
BETTER  Backups: still CLOSED, controls holding it 1 -> 2
BETTER  Customer data: UNPROVEN -> CLOSED
BETTER  Payroll system: OPEN -> CLOSED
No change: Code repository
```

One change, and three of the four targets are better off. Your files are never touched. When you do approve an exception, the menu shows you the row to add to your table, or the finished record to paste into `exceptions.yaml`. The website does the same, or adds it to the company that you are filling in there.

## Every command

| Command | What it does |
|---|---|
| `soacut [company]` | Opens the menu, on your company if you name it |
| `soacut check [company]` | Every target, its path, and the fewest changes that cut it |
| `soacut validate [company]` | Checks the files only, and names the place of every mistake: the sheet and row, or the file and line |
| `soacut explain CONTROL@ASSET [company]` | Why one control counts on one asset, or does not |
| `soacut try [company] --exception CONTROL@ASSET` | What an exception would open. Add a substitute after a colon: `A.8.16@backups:A.8.2` |
| `soacut try [company] --fix CONTROL@ASSET` | What a fix would improve |
| `soacut forecast [company]` | What changes by itself as evidence and exceptions run out |
| `soacut diff BEFORE AFTER` | Compares two companies, or one before and after, and says what got better or worse |
| `soacut init [name]` | Creates a company to fill in: a folder with the seven files, or one file if the name ends in `.xlsx` or `.docx`. It never writes over existing ones |
| `soacut ui [company]` | Opens the website on your own files, on this computer only |

`[company]` is an Excel, Word, CSV, JSON, YAML, or ZIP file, several of them, or the folder that they are in. Leave it out, and SOACUT uses the folder you are in if it holds an `org.yaml`, and `isms` if it does not. `CONTROL@ASSET` is a control number and the `id` of an asset, such as `A.8.5@vpn-contractors`.

| Option | Works with | Meaning |
|---|---|---|
| `--at DATE` | `check` `explain` `try` `forecast` `diff` | The result on another date, such as `2027-06-01`. Without it: `as_of` in `org.yaml`, or else today |
| `--from ID` | `check` `try` `forecast` `diff` | Start from this entry point or asset, as if it were already breached. Can be repeated |
| `--format NAME` | `check` `diff` | `text` or `github`, and for `check` also `json` and `md` |
| `--fail-on LEVEL` | `check` | Which status counts as a failure: `open` (the default), `unproven`, or `never` |
| `--days 90` | `forecast` | How far to look ahead. The default is 180 |
| `--all` | `forecast` | Also list the dates that change no target |
| `-o FILE`<br>`--output FILE` | `check` `explain` `try` `forecast` `diff` | Write to a file instead of the screen |
| `--lang ar` | everything | Arabic instead of English, for results and reasons and for the files that `init` creates |
| `--port 4200`<br>`--no-open` | `ui` | Another port than 4173, and no browser |
| `--help`<br>`--version` | alone | The short form of this page, and the version |

| Exit code | Meaning |
|---|---|
| `0` | Fine |
| `1` | A target reached the `--fail-on` level, or `try` and `diff` found a target that got worse |
| `2` | A mistake in the files or in the command, with a message that says which |

<details>
<summary><b><code>check</code></b>: the whole answer</summary>

```console
$ soacut check examples/baydar
Baydar Retail (fictional)  as of 2027-01-15

The SoA says    91 of 91 applicable controls are implemented (100%)
The paths say   2 open, 1 unproven, 1 closed
On the map      20 claims of protection: 13 hold, 1 unproven, 6 do not hold
...
OPEN  Payroll system
  Internet
   |  Signing in with a stolen contractor account (C-02)
   |  x A.8.5 Secure authentication: Contractor VPN is excepted by EX-01 until 2027-03-31
  Contractor VPN
   |  Direct access inside the network (C-07)
   |  x A.8.22 Network segregation: Legacy server is excepted by EX-02 until 2027-06-30
  Legacy server
   |  The working hours export account (C-12)
   |  x A.8.3 Access restriction: does not cover Payroll system
  Payroll system
  Any one of these cuts it:
    1. Apply A.8.5 to Contractor VPN and close EX-01
    2. Apply A.8.22 to Legacy server and close EX-02
    3. Extend A.8.3 to cover Payroll system
...
Fewest changes that close every target: 2
  1. Apply A.8.5 to Contractor VPN and close EX-01
  2. Apply A.8.7 to Developer laptops and close EX-03
  A change counts once it is in the files, with evidence

Risk register
  R-01 Customer data leak: the stated residual 5/25 has no proof behind it, the path is not proven closed
  R-02 Payroll tampering: the stated residual 4/25 does not match the records, the path is open
  R-03 Source code theft: the stated residual 4/25 does not match the records, the path is open

Record notes
  EX-06 (A.8.24) ran out on 2026-12-31 and was never closed
  EV-02 (A.8.8) ends on 2027-02-05
```

`x` is a control that does not hold, `?` is one that nothing proves, and `+` is one that holds. The full output is in [`examples/baydar/expected`](examples/baydar/expected).

</details>

<details>
<summary><b><code>explain</code></b>: why one control counts, or does not</summary>

```console
$ soacut explain A.8.2@customers-db examples/baydar
As of 2027-01-15
A.8.2 Privileged access on Customer data
  1. Is it implemented in the SoA, and able to stop an attacker? yes
  2. Does it cover this asset? yes
  3. Is it free of open exceptions, or properly compensated? yes
  4. Is its evidence passing and still valid? unproven
  5. Is the measured response within target? not needed
  Result: unproven
  Why: its evidence on Customer data expired on 2026-12-31 (EV-09)
  Record: examples/baydar/evidence.yaml:65
```

</details>

<details>
<summary><b><code>try</code></b>: an exception that opens no target, and still exposes a server</summary>

```console
$ soacut try examples/baydar --exception A.8.22@app-server
Nothing changes for any target
Other assets now exposed: Application server (OPEN)
```

</details>

<details>
<summary><b><code>forecast</code></b>: what changes while nobody touches anything</summary>

```console
$ soacut forecast examples/baydar
Baydar Retail (fictional)  2027-01-15 -> 2027-07-14

2027-05-01  Backups: CLOSED -> UNPROVEN (evidence EV-12 expired, exception EX-04 ran out)

10 other dates change records but no target. List them with --all
```

</details>

<details>
<summary><b>Files and scripts</b>: a report, JSON, and exit codes</summary>

<br>

```sh
soacut check my-company --format md -o report.md        # a report for people
soacut check my-company --format json -o result.json    # everything, for a program
soacut check my-company --fail-on unproven              # exit code 1 unless every target is closed
```

The JSON holds the full analysis: every target with its path and plans, the status of every asset, every claim of protection, the risks, and the notes.

</details>

## Your own company

Start with one target and the few ways that lead to it. You can have a first honest answer today, long before the picture is complete.

The [menu](#the-terminal-menu) gives you an Excel file to fill in, and the [website](#give-it-your-company) a form. This part is about the text files that hold the same records: for Git, for pull requests, and for seeing how it all works.

```console
$ soacut init my-company
Created my-company with 7 files. Fill them in, then run: soacut check my-company
$ soacut check my-company
...
OPEN  Customer data
  Internet
   |  Signing in with a stolen account (C-01)
   |  x A.8.5 Secure authentication: planned but not implemented
  Staff VPN
   |  Direct network access (C-02)
   |  x A.8.22 Network segregation: planned but not implemented
  Customer data
...
```

The template is a tiny company with one way in, and nothing is in place yet. Two edits teach you the whole logic.

**First edit.** In `controls.yaml`, change the line of A.8.5 to say that it is implemented:

```yaml
- { id: A.8.5, status: implemented, scope: all, owner: IT Manager, why: MFA on every sign-in }
```

Run `soacut check my-company` again. The target turns from **open** to **unproven**: you said it is there, and nothing shows that it works.

**Second edit.** In `evidence.yaml`, replace the `[]` at the end with the proof, and use your own dates:

```yaml
- id: EV-01
  control: A.8.5
  assets: [staff-vpn]
  type: MFA settings export
  collected_on: 2026-12-01
  valid_until: 2027-05-31
  result: pass
  location: evidence/2026-12/mfa.json
```

Now it is **closed**, held by one control, until that evidence expires. `soacut ui my-company` shows the same thing in the browser, and picks up every edit when you come back to the page.

### The seven files

| File | What it holds |
|---|---|
| `org.yaml` | The company, the scope of the ISMS, and where an attacker starts |
| `assets.yaml` | The assets. The ones that matter most carry `crown_jewel: true`, and those are your targets |
| `connections.yaml` | Who can reach what, how, and which controls would each stop it alone |
| `controls.yaml` | The SoA: every control, its status, and the assets it really covers |
| `exceptions.yaml` | Where a control does not apply, who approved that, and until when |
| `evidence.yaml` | Proof that a control works on an asset, and the last day it counts |
| `risks.yaml` | The risk register. Scores that do not match the paths are pointed out |

You already have six of them in some form. `connections.yaml` is the one that is new, and it is where the value comes from.

### Fill them in well

- **Work backwards from the target.** How is it reached? And how is that reached? Stop when you arrive at the internet. Three to seven targets are plenty.
- **One way in is one connection.** A known flaw in a component and a flaw in your own code are two ways into the same shop. Write two connections, or patching the first will seem to close the second.
- **Name a control in `guarded_by` only if it would stop that way alone.** If nothing would, write `[]`. That honesty is what makes the answer worth reading.
- **Nothing is "partly implemented".** Write `implemented`, and list in `scope` the assets it really covers. The missing part then shows up, instead of hiding behind a word.
- **An exception that ran out is still a gap.** The approval ended, the hole did not. Write `closed_on` when the control is back in place, and not before.
- **Evidence has to name the asset.** A test on one server says nothing about the next one.
- **Direction matters.** A connection from A to B does not mean one from B to A.

<details>
<summary><b>Every field of every file</b></summary>

<br>

- All seven files are required. Write `[]` in the ones you have nothing for yet.
- Dates are `YYYY-MM-DD`, and the last day still counts.
- The `id` of an asset or an entry point is yours to choose, in lowercase letters, digits, and dashes. The other records are numbered: `C-01`, `EX-01`, `EV-01`, `R-01`.
- Names, reasons, and other free text can be written in both languages: `{ en: ..., ar: ... }`.
- A field that SOACUT does not know is an error, so a typing mistake never passes in silence.

**`org.yaml`**

| Field | Required | Value |
|---|---|---|
| `name` | yes | The name of the company |
| `scope` | yes | What the ISMS covers |
| `entry_points` | yes | At least one, each with `id`, `name`, and an optional `description` |
| `as_of` | no | A fixed date, for examples only. A real company leaves it out |

**`assets.yaml`**

| Field | Required | Value |
|---|---|---|
| `id` `name` `owner` | yes | `owner` is a job title |
| `type` | yes | `network` `server` `database` `application` `endpoint` `storage` `service` |
| `classification` | yes | `public` `internal` `confidential` `restricted` |
| `crown_jewel` | no | `true` for a target. At least one asset needs it |
| `notes` | no | Text |

**`connections.yaml`**

| Field | Required | Value |
|---|---|---|
| `id` | yes | `C-01` and so on |
| `from` | yes | An entry point or an asset |
| `to` | yes | An asset. The controls are judged on this one |
| `how` | yes | The way across, such as "Signing in with a stolen account" |
| `guarded_by` | yes | The controls that would each stop it alone, or `[]` |

**`controls.yaml`**

| Field | Required | Value |
|---|---|---|
| `id` | yes | An Annex A number such as `A.8.5`, or your own starting with `X-` |
| `status` | yes | `implemented` `planned` `not_applicable` |
| `scope` | yes | `all`, or the list of assets it really covers |
| `owner` `why` | yes | Text |
| `response_target_minutes` | for controls that detect | How fast the response has to be |
| `title` `guard` | for `X-` controls only | Its name, and `block` or `detect` |

**`exceptions.yaml`**

| Field | Required | Value |
|---|---|---|
| `id` `control` `reason` `approved_by` | yes | The control has to be in the SoA |
| `assets` | yes | At least one |
| `approved_on` `expires_on` | yes | Dates |
| `closed_on` | no | Only once the control applies again |
| `compensating` | no | Substitute controls. Each one is put through the same five questions |

**`evidence.yaml`**

| Field | Required | Value |
|---|---|---|
| `id` `control` `type` `location` | yes | `location` is where you keep the proof. SOACUT does not open it |
| `assets` | yes | A list, or `all` |
| `collected_on` `valid_until` | yes | Dates |
| `result` | yes | `pass` or `fail` |
| `measured_response_minutes` | no | How long the response took in a drill |

**`risks.yaml`**

| Field | Required | Value |
|---|---|---|
| `id` `title` `asset` `owner` | yes | One asset for each risk |
| `controls` | yes | The controls that treat it, or `[]` |
| `inherent` `residual` | yes | `{ likelihood, impact }`, each from 1 to 5, before and after treatment |
| `treatment` | yes | `modify` `accept` `avoid` `share` |

</details>

## How it decides

The attacker arrives at an asset, and a control is supposed to be in the way. The SoA says "implemented". SOACUT asks five questions, in this order, and stops at the first answer that settles it:

| | Question | Where the answer is | If the answer is no |
|:-:|---|---|---|
| **1** | Is it implemented in the SoA, and able to stop an attacker? | `controls.yaml` | It does not hold |
| **2** | Does it cover this asset? | `scope` in `controls.yaml` | It does not hold |
| **3** | Is it free of open exceptions, or properly compensated? | `exceptions.yaml` | It does not hold, unless a substitute passes these same five questions |
| **4** | Is its evidence passing and still valid? | `evidence.yaml` | A failed test: it does not hold. Missing or expired: **unproven** |
| **5** | Is the measured response within target? Asked only of controls that detect, or that have a `response_target_minutes` | `evidence.yaml` | Too slow: it does not hold. Never measured: **unproven** |

If the control holds, the attacker stops there. If it does not, they walk on to the next asset. Follow every way in like that, and each target ends up in one of three states:

| | It means |
|---|---|
| **Open** | There is a path to it on which no control holds. |
| **Unproven** | There is no such path, but there is one where a control might hold and nothing proves it. |
| **Closed** | On every recorded path, at least one control holds. |

**Unproven is not a polite word for open.** An exception is a written admission that the control does not apply, so that gap is certain. Expired evidence does not mean that a control has stopped working. It means nobody can show that it works. An auditor would object if the two were mixed, and would be right.

**Not every control can stop an attacker.** A policy or a training plan matters, but it does not stop anyone halfway across a network. If it counted, a company could close every path by writing "security policy" on each one. So of the 93 controls in Annex A, the list at the end of ISO/IEC 27001, 29 count as able to block, 3 detect and count only when the response is fast enough, and 61 never count as a barrier. **This sorting is the judgement of this project, not part of the standard.** It is one short column in [`catalog.ts`](packages/core/src/catalog.ts). Read it, and open an issue if you disagree.

**The fewest changes really are the fewest.** Every solution has to cut the first open path somewhere, so SOACUT tries every cut on it, then moves on to the next path that is still open: first with one change, then with two, then with three. The tests compare the result with a complete search on 250 random networks every time they run. If a plan needs more than eight changes, or the network is too large for a full search, the answer is approximate and says so.

**Closed is not the end of the story.** A closed target also shows how many controls hold it on its weakest path. In the example, Backups is closed and held by one. When that one goes, the path opens.

## In pull requests

Keep the seven files in a repository, and a change that opens a path fails the pull request, with a comment on the line that caused it. The person approving it sees what the exception opens before it is in force.

```yaml
# .github/workflows/isms.yml
name: ISMS
on:
  push:
    branches: [main]
  pull_request:
permissions:
  contents: read
jobs:
  paths:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
      - uses: Senx0/soacut@v1
        with:
          folder: isms
```

| When | What happens |
|---|---|
| In a pull request | It compares the files before and after. If any target got worse, the check fails and the comment is on the line. |
| On `main` | It checks the folder as it is, and fails when a target reaches the `fail-on` level. |
| The first time the files appear | There is nothing to compare with, so it shows the result and does not fail. |

| Input | Default | Meaning |
|---|---|---|
| `folder` | `isms` | The folder that holds the seven files |
| `fail-on` | `open` | Outside pull requests: `open`, `unproven`, or `never` |
| `base` | the base of the pull request | The commit to compare with. Empty means a plain check |

The full report is in the summary of the job. Taking a target off the list counts as worse, so nobody can hide a path by deleting where it leads.

> [!IMPORTANT]
> ISMS records describe your weak points. Keep the repository that holds them private.

## What leaves your computer

Nothing.

- The engine has no network code. The commands and the menu read your files from the disk and never write to them. Only the first start uses the internet, to download the libraries that SOACUT is built from.
- The website asks for nothing outside its own address: no analytics, no external fonts, no external scripts. The built version carries a content security policy that has the browser enforce it.
- What you fill in or attach on the website stays in that browser tab. A refresh keeps what you filled in, and closing the tab removes it, unless you have the browser reopen that tab.
- `soacut ui` listens on `127.0.0.1` only, is read-only, and refuses requests made under any other host name, so a page you visit cannot reach your files through it.
- The menu keeps one small file with your language and the place of the company you opened last. Nothing from your records goes into it.

## What it does not do

- **It does not look at systems.** It reads records. It is not a scanner, and it does not replace a penetration test or an audit.
- **It only sees what is written down.** An exception that nobody recorded, or a way in that nobody listed, is not in the answer.
- **Closed** means that the records show no path. It does not mean that the company cannot be breached.
- **Open** means that your own records admit a way in. It does not mean that anyone has used it.

| | Looks at | Tells you |
|---|---|---|
| Scanners and attack path tools | the live systems | what is technically exposed right now |
| Registers and GRC platforms | each record by itself | what is implemented, approved, or overdue |
| **SOACUT** | the records, read together as a path | whether what you wrote down still leaves a way in |

## Questions

<details>
<summary><b>Do I have to write YAML?</b></summary>

<br>

No. The menu and the website both read Excel, Word, and CSV, and both give you a ready file to fill in. YAML is for the day you want your records in Git and checked in every pull request. The website saves any company that way too.

</details>

<details>
<summary><b>Why is one control enough to close a step?</b></summary>

<br>

Because a connection is one single way across, and a control is listed on it only if it would stop that way alone. If you need two controls together, you are looking at two ways across, and they belong in two connections.

</details>

<details>
<summary><b>What stops a company from lying in the files?</b></summary>

<br>

Nothing, as with any record. But in Git every change carries a name, deleting a target counts as making things worse, and every piece of evidence has to say where it is kept, so someone can go and look.

</details>

<details>
<summary><b>Why is there no score out of 100?</b></summary>

<br>

A score needs weights, and the weights would be invented. Every number here is a real count: how many controls hold, how many changes cut the path, how many controls stand between an attacker and a target.

</details>

<details>
<summary><b>Why do I have to write the connections by hand?</b></summary>

<br>

So that the tool never needs access to anyone's network. You describe the targets and what surrounds them, not every device. The whole fictional company is 12 assets and 19 connections.

</details>

<details>
<summary><b>Everything is closed. Can I relax?</b></summary>

<br>

Look at how many controls hold each target first. If the answer is one, all of your protection rests on it. Then look at the timeline, because its evidence has an end date.

</details>

<details>
<summary><b>I closed every exception, and now the targets are unproven. Why?</b></summary>

<br>

Because closing an exception on paper proves nothing yet. Collect the evidence that the control now works on that asset, record it, and the target closes.

</details>

<details>
<summary><b>Does it work without ISO 27001?</b></summary>

<br>

Yes. The engine knows controls, scopes, exceptions, and evidence, and nothing about the standard. Write your own controls with ids that start with `X-`. It will remind you that the SoA has none of the controls of Annex A, but that is a warning and stops nothing.

</details>

<details>
<summary><b>How large a company can it handle?</b></summary>

<br>

The sample company takes less than a millisecond. The time grows with the size of the company and with the number of ways that lead to the same place. When it was measured, 300 assets with 390 connections took about half a second, 300 assets with 840 connections took less than two seconds, and 1,500 assets with 2,850 connections took about seven.

</details>

## If something goes wrong

| You see | Do this |
|---|---|
| Windows does not want to open **SOACUT** | Choose **More info**, then **Run anyway**. Without such a button: right-click the ZIP file, choose **Properties**, tick **Unblock**, and unpack it again. |
| `Unpack the ZIP file first` | **SOACUT** was opened from inside the ZIP file. Right-click the ZIP file, choose **Extract All**, and open it in the new folder. |
| A page about Node.js in the browser | Node.js is missing or too old. The page says how to install it. |
| `SOACUT is not ready yet` | The first start could not download what it needs. Check the internet connection, and open it again. |
| `soacut` is not recognised, or not found | In the project folder, run `npm start` once, and `npm link -w @soacut/cli` after it. The other way round creates no command. |
| `EACCES` while linking | Your Node.js was installed for the whole system, and `npm` may not write there. Skip the link, and use `node packages/cli/dist/soacut.mjs` from the project folder. |
| `running scripts is disabled on this system` | PowerShell is refusing to start `npm`. Use Command Prompt, or write `npm.cmd` and `soacut.cmd` in place of `npm` and `soacut`. |
| `SOACUT needs Node 22.12 or newer` | Install the current version from [nodejs.org](https://nodejs.org). |
| `Folder not found: isms` | You are not in the folder that holds it. Name the file or the folder in the command, or create one with `soacut init`. |
| `controls.yaml:65  error  BAD_VALUE` | There is a mistake on that line of that file, and the message says what was expected there. |
| `Port 4173 is already in use` | Pick another one: `soacut ui my-company --port 4200`. |
| `The website is not built` | Run `npm run build`. |
| Arabic letters that look cut or broken | The terminal inside an editor or another program may have no font for them. Open **SOACUT** with a double click, or use Windows Terminal. |
| A list of commands instead of the menu | The menu needs a real terminal window. In a script or a log, use a command. |
| The website is in Arabic | Press **English** at the top. It remembers. |
| `This format cannot be read` | It is an old or foreign format, such as `.xls` or PDF. Save it as `.xlsx`, `.docx`, or `.csv` from its program, and open that. |

## Working on the code

```sh
npm run dev          # the website, updated as you edit
npm run format       # tidies the code
npm run typecheck    # checks the types
npm run build        # builds the website and the command
npm test             # the engine, the commands, the menu, and this README
npm run e2e          # the website in a real browser
npm run look         # photographs every screen into look/
npm run images       # takes the pictures of this README again
```

Build before you test. `e2e`, `look`, and `images` need `npx playwright install chromium` once.

| Folder | What is in it |
|---|---|
| [`packages/core`](packages/core) | The engine: it reads the files in every format, decides, and explains. No Node code and no browser code |
| [`packages/cli`](packages/cli) | The commands, the terminal menu, and the local server |
| [`packages/web`](packages/web) | The website. It runs on React, yaml, and fflate, and nothing else |
| [`examples/baydar`](examples/baydar) | The fictional company, with the exact output that the tests expect |
| [`docs/SPEC.md`](docs/SPEC.md) | The full specification, in Arabic |
| [`action.yml`](action.yml) | The check for pull requests |

All logic lives in the engine, once, and the website and the terminal only show it. The tests compare the output of the commands letter by letter, check every page of the website for accessibility in both languages, on a laptop and on a phone, and run every example in this file to see that it still says the same.

Ideas, corrections, and disagreements are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) says how to start, and [SECURITY.md](SECURITY.md) how to report a weakness in private.

## Licence

SOACUT belongs to [Senx0](https://github.com/Senx0) ([LinkedIn](https://www.linkedin.com/in/salma-ahmad-/)) and is free under the [MIT licence](LICENSE): use it, change it, and build on it, at work too, as long as the copyright notice stays with it.

The font is IBM Plex Sans Arabic, under the SIL Open Font License. The licences of everything that is built into the website travel with it, in `licenses.md`.

Baydar Retail is made up, and any likeness to a real company is unintended. ISO/IEC 27001 belongs to ISO and IEC. This project is not connected to them, and it contains none of the text of the standard: only the numbers of controls and clauses, with wording of its own.

<p align="center">
  <a href="https://www.linkedin.com/in/salma-ahmad-/">
    <picture>
      <source media="(max-width: 600px)" srcset="docs/images/owner-phone.png">
      <img src="docs/images/owner.png" width="100%" alt="A project by Senx0. LinkedIn: linkedin.com/in/salma-ahmad-">
    </picture>
  </a>
</p>

<p align="center"><b>S</b>tatement <b>O</b>f <b>A</b>pplicability: <b>C</b>ontrols <b>U</b>nder <b>T</b>est</p>
