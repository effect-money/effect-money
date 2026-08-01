# Benchmarks

Run `bun run bench` on an otherwise idle machine. Tinybench warms each case for
100 ms and measures it for at least 250 ms. Results are useful for finding
regressions on the same hardware; they are not claims that this package is
faster than another package.

The suite covers rational normalization, large arithmetic, exact decimal
parsing, money addition, allocation at 2/10/100/10,000 recipients, exchange
conversion, schema encode/decode, and locale formatting. The large allocation
case is especially useful for spotting work that accidentally scales with the
amount rather than the number of recipients.
