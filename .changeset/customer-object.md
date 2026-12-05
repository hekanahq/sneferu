---
"@hekana/sneferu-core": minor
"@hekana/sneferu-runtime": minor
"@hekana/sneferu-components": minor
"@hekana/sneferu-controllers": minor
---

The customer object. Templates read `customer.logged_in` and `customer.first_name`, and only those. Because page HTML is shared between visitors, the server always renders them signed out and no host input can change that, so no name or email can reach a cached page. The new `hk-customer` tag (parts `out` and `in`) and `hk-customer-name` show the signed-in state in the browser: the `customer` controller asks the host's new optional `customer()` and swaps the parts, writing the first name as text. See The customer object in the language reference.
