# My Magical VIP

My Magical VIP provides guided Disney park booking packages where guests select travel dates and parks, complete checkout through Shopify, and have their confirmed days tracked for daily capacity and blackout management.

## Language

**Appointment**:
A confirmed single-day park service reservation recorded for a paid Shopify order.
_Avoid_: booking row, reservation slot

**Blackout Date**:
A calendar date closed to new guest bookings, added manually by staff or triggered automatically when standard daily booking capacity is reached.
_Avoid_: blocked date, unavailable day

**Booking Properties**:
The structured trip details—booked dates, selected parks, line-item identifier, and product type—passed from booking confirmation into Shopify checkout and returned on order completion.
_Avoid_: cart metadata, webhook payload fields

**Checkout Webhook**:
The signed post-checkout notification sent by Shopify after a paid order so the business can record Appointments and update Blackout Dates.
_Avoid_: checkout hook, order callback

**Multi-Pass**:
A service product type whose confirmed orders record Appointments without triggering automatic Blackout Dates.
_Avoid_: standard package, full-day package
