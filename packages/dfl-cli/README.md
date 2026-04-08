# @nextera.one/openact-dfl-cli

CLI commands for authoring and validating DFL files and coordinates.

Examples:

```bash
dfl new law --id law.transfer.security --title "Transfer Security" --out law.json
dfl validate --type law --file law.json
dfl coordinate build --law law.transfer.security --law-version 1.2.0 --tps TPS.y29.M04.W01.D7.H07.m30
```
