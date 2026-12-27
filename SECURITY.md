# Security

## Report a weakness

Please do not describe it in a public issue. On GitHub, open the **Security and quality** tab of this repository and press **Report a vulnerability**. Only the maintainers can read what you write there. If the button is missing, open an issue that says nothing more than that you have something to report.

Say what someone could do with it, how to repeat it, and which version you used (`soacut --version`, or the commit). Do not attach real ISMS records. The fictional company in `examples/baydar`, or a new folder from `soacut init`, is enough to show it.

## What matters most

SOACUT reads files that describe the weak points of a company. So these come first:

- records, or any part of them, that leave the computer or the browser
- a page on the internet that can read them through `soacut ui`
- a record that runs as code, in the website or in the terminal
- a folder that makes a command write where it should not
- a pull request that makes the GitHub action run code, or that hides a path which got worse

A wrong answer about a path is a mistake and not a weakness. A normal issue is the right place for it.

## Versions

Fixes go into the latest version, on `main`.
