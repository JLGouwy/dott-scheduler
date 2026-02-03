# Dott Meeting Room Scheduler

## What This Is

A booking website for a coworking space's meeting room. Prospects can check availability, book time slots, and provide company details for invoicing. The cowork team approves bookings manually (since physical key handover is required) and manages everything through a simple backoffice.

## Core Value

Anyone can book the meeting room online and the team can manage approvals — replacing informal booking requests with a structured system.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Prospect can view calendar showing available/unavailable slots
- [ ] Prospect can book a slot (minimum 60 min, 30-min increments, starts on hour or half-hour)
- [ ] Room available 9am-8pm, 7 days a week
- [ ] Price displayed during booking: €10/hour excluding VAT
- [ ] Prospect enters company details: company name, VAT number, first name, last name, email, phone
- [ ] 24h cancellation policy displayed during booking flow
- [ ] Team receives email notification when booking is submitted
- [ ] Password-protected backoffice showing all bookings with status
- [ ] Team can approve or decline pending bookings in backoffice
- [ ] Client receives email on approval/decline with cancellation link (team CC'd)
- [ ] Client can cancel booking via link in email (confirmation required)
- [ ] Cancellation email includes link to booking page for rebooking

### Out of Scope

- Online payment — invoices sent at end of month, no payment integration
- User accounts — no registration, just company details per booking
- Self-service modification — cancel and rebook instead
- Multiple rooms — single meeting room only
- Automatic door/code access — physical key handover required

## Context

- Single meeting room in a coworking space
- Growing demand prompted need for structured booking system
- Team must physically hand over keys, so approval is about logistics (can someone be there?)
- No automatic access control — approval ensures team availability
- Invoicing happens outside the system (end of month based on collected company details)

## Constraints

- **Pricing**: €10/hour excluding VAT — fixed rate, no discounts or packages
- **Cancellation**: 24h policy — must be clearly communicated during booking
- **Access**: Password-protected backoffice — simple auth, no user management
- **Invoicing**: Company details required — VAT number needed for B2B invoicing

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| No user accounts | Keep v1 simple, collect details per booking | — Pending |
| Cancel-only, no modify | Simpler flow, rebook instead of edit | — Pending |
| Manual approval required | Physical key handover, no automatic access | — Pending |
| Password-protected URL for backoffice | Simple auth without user management overhead | — Pending |

---
*Last updated: 2026-02-03 after initialization*
