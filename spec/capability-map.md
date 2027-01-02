# Capability Map: Ten Minutes for iPhone - V2

V2 extends the iPhone app in four versions. The owner approved the split on
2027-01-01, and on 2027-01-02 added languages and chose the order below. Version
2.0 is implemented and part of the [app's spec](SPEC-iphone-app.md). Versions 2.1
to 2.3 are open.

| Module id | What it adds | Depends on | Spec | Issue |
| --- | --- | --- | --- | --- |
| `iphone-appointment` | Version 2.0: appointment date, ticking off questions, health conditions and "What was agreed" | none | [SPEC-iphone-appointment](SPEC-iphone-appointment.md) | [#22](https://github.com/azebro/ten-minutes/issues/22) |
| `iphone-languages` | Version 2.1: the app in Italian, and a button that switches the titles for the doctor | `iphone-appointment` | [SPEC-iphone-languages](SPEC-iphone-languages.md) | [#21](https://github.com/azebro/ten-minutes/issues/21) |
| `iphone-diary` | Version 2.2: short dated entries to track something over weeks, in the person's own words | `iphone-appointment` | none yet | [#24](https://github.com/azebro/ten-minutes/issues/24) |
| `iphone-photos` | Version 2.3: photos in a note | `iphone-appointment` | none yet | [#23](https://github.com/azebro/ten-minutes/issues/23) |

Build order: `iphone-appointment`, then `iphone-languages`, then `iphone-diary`,
then `iphone-photos`. Languages, diary and photos each depend only on
`iphone-appointment`. Their order is the owner's choice, not a dependency.

From 2.1 on, every new text in the app needs an Italian version. That also holds
for the diary and the photos. The [spec of 2.1](SPEC-iphone-languages.md) sets
this rule in AC-14.12.
