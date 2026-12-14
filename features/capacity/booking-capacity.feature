Feature: Booking capacity, Blackout Dates, and Checkout Webhook verification
  As the business
  I want booked capacity, Blackout Dates, and Checkout Webhook validation handled reliably
  So that guests only select available dates and deployments can be verified safely without placing real orders

  Rule: Public availability reflects recorded Blackout Dates

    Scenario: Public availability exposes Blackout Dates to the calendar
      Given Blackout Dates exist in the system
      When a guest opens the date picker
      Then those dates should be marked unavailable for selection

  Rule: Checkout Webhook enforces signature authenticity and Booking Properties validity

    Scenario Outline: Checkout Webhook rejects unauthorized requests
      Given a Checkout Webhook request with <auth_condition>
      When the Checkout Webhook is received
      Then the request should be rejected as unauthorized
      And no Appointments or Blackout Dates should be recorded

      Examples:
        | auth_condition                             |
        | a missing signature                        |
        | an invalid signature                       |
        | a signature with an unexpected length      |
        | an unconfigured webhook verification secret |

    Scenario Outline: Checkout Webhook rejects malformed or incomplete payloads
      Given a properly signed Checkout Webhook with <payload_condition>
      When the Checkout Webhook is received
      Then the request should be rejected as a bad request
      And no Appointments or Blackout Dates should be recorded

      Examples:
        | payload_condition                   |
        | malformed JSON                      |
        | missing or empty line items         |
        | missing line item properties        |
        | missing required Booking Properties |

    Scenario: Booking Properties round-trip consistently from booking confirmation to Checkout Webhook
      Given a guest confirms one or more travel dates with one or more selected parks and a product type
      When Booking Properties are encoded for checkout and parsed by the Checkout Webhook
      Then each parsed booking entry should preserve the original date, park selections, line item identifier, and product type

  Rule: Accepted Checkout Webhooks record Appointments and manage Blackout Dates

    Scenario: Completed bookings create Appointments for each booked day
      Given a properly signed Checkout Webhook for a paid Shopify order with valid Booking Properties
      When the Checkout Webhook is accepted
      Then an Appointment should be created for each booked date entry
      And each Appointment should store the Shopify order, line item, date, park selection, and product type
      And signature digests and raw order payloads should not be emitted in routine logs

    Scenario: Full dates become Blackout Dates for standard bookings
      Given a non-Multi-Pass booking is processed by the Checkout Webhook
      When a date reaches three or more Appointments
      Then that date should be recorded as a Blackout Date
      And dates with fewer than three Appointments should remain open

    Scenario: Multi-Pass bookings do not create Blackout Dates
      Given a booking has the product type Multi-Pass
      When the Checkout Webhook is accepted
      Then Appointments should still be created
      But the booked dates should not be turned into Blackout Dates by that booking

    Scenario: Multi-day orders continue processing remaining days after a single-day write error
      Given a properly signed Checkout Webhook includes multiple booked dates
      And recording an Appointment fails for one of the booked dates
      When the Checkout Webhook is processed
      Then the error should be logged
      And the remaining booked dates should still be processed
      And the Checkout Webhook should still acknowledge receipt to prevent duplicate retries

  Rule: Checkout Webhook verification protects live booking data

    Scenario: Rollout verification runs automated Checkout Webhook checks without placing a Shopify order
      Given code changes are prepared for rollout
      When automated verification runs locally or in continuous integration
      Then Checkout Webhook signature checks, Booking Properties parsing, Appointment recording, and Blackout Date rules should be verified without placing a Shopify order or touching production data

    Scenario: Live Checkout Webhook verification performs zero database writes by default
      Given a running application with a configured webhook verification secret
      When an operator or agent runs the default Checkout Webhook verification check
      Then unsigned and invalid-signature requests should be verified as unauthorized
      And a validly signed request missing required Booking Properties should be verified as a bad request
      And zero Appointments or Blackout Dates should be written during the check

    Scenario: Live write verification is restricted to local isolated test databases
      Given an operator or agent requests full write-and-cleanup Checkout Webhook verification
      When the target is not a local server or no dedicated test database separate from the primary database is configured
      Then the verification check should refuse to run before sending any mutating request
      And when run against a local server with an isolated test database, created synthetic Appointments and Blackout Dates should be verified and removed afterward
