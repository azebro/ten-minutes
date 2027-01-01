# Capability Map: Ten Minutes for iPhone - V2

V2 extends the iPhone app in three versions; the owner approved this split and
order on 2027-01-01. Version 2.0 is implemented and part of the
[app's spec](SPEC-iphone-app.md). Versions 2.1 and 2.2 are open.

| Module id | What it adds | Depends on | Spec | Issue |
| --- | --- | --- | --- | --- |
| `iphone-appointment` | Version 2.0: appointment date, ticking off questions, health conditions and "What was agreed" | none | [SPEC-iphone-appointment](SPEC-iphone-appointment.md) | [#22](https://github.com/azebro/ten-minutes/issues/22) |
| `iphone-photos` | Version 2.1: photos in a note | `iphone-appointment` | none yet | [#23](https://github.com/azebro/ten-minutes/issues/23) |
| `iphone-diary` | Version 2.2: short dated entries to track something over weeks, in the person's own words | `iphone-appointment` | none yet | [#24](https://github.com/azebro/ten-minutes/issues/24) |

Build order: `iphone-appointment`, then `iphone-photos`, then `iphone-diary`.
Photos before the diary is the owner's choice, not a dependency.

More languages ([#21](https://github.com/azebro/ten-minutes/issues/21)) are not
part of V2.
