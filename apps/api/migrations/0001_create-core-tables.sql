-- Up Migration
CREATE TABLE instruments (
  symbol text PRIMARY KEY CHECK (symbol ~ '^[A-Z0-9]+$'),
  name   text NOT NULL CHECK (btrim(name) <> ''),
  sector text NOT NULL CHECK (btrim(sector) <> '')
);

CREATE TABLE daily_prices (
  symbol     text NOT NULL REFERENCES instruments (symbol),
  trade_date date NOT NULL,
  open       numeric(12, 2) NOT NULL CHECK (open > 0),
  high       numeric(12, 2) NOT NULL CHECK (high > 0),
  low        numeric(12, 2) NOT NULL CHECK (low > 0),
  close      numeric(12, 2) NOT NULL CHECK (close > 0),
  volume     bigint NOT NULL CHECK (volume >= 0),
  PRIMARY KEY (symbol, trade_date),
  CONSTRAINT daily_prices_ohlc_check
    CHECK (high >= GREATEST(open, low, close) AND low <= LEAST(open, close)),
  -- PostgreSQL sorts NaN above every number, so a NaN in any price would also make high NaN.
  CONSTRAINT daily_prices_not_nan_check CHECK (high < 'NaN')
);

-- Serves "latest date" and "is there any data for this date"; the primary key serves lookbacks.
CREATE INDEX daily_prices_trade_date_idx ON daily_prices (trade_date);

CREATE TABLE watchlist (
  symbol   text PRIMARY KEY REFERENCES instruments (symbol),
  added_at timestamptz NOT NULL DEFAULT now()
);

-- Down Migration
DROP TABLE watchlist;
DROP TABLE daily_prices;
DROP TABLE instruments;
