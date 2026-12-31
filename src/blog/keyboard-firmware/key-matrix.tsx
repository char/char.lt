const rows = [0, 1, 2, 3];
const columns = [0, 1, 2, 3];

function PinLevel() {
  return (
    <span class="pin-level">
      <span class="hi">HI</span>
      <span class="lo">LO</span>
    </span>
  );
}

export default function KeyMatrix() {
  return (
    <div class="key-matrix-grid">
      <div class="mcu">microcontroller</div>
      <div class="columns" role="radiogroup" aria-label="driven column">
        {columns.map((column) => (
          <div class="column" data-column={column}>
            <label class="pin">
              {`col ${column} `}
              <PinLevel />
              <input
                type="radio"
                name="key-matrix-column"
                aria-label={`col ${column}`}
                checked={column === 0}
              />
            </label>
            <div class="wire" />
          </div>
        ))}
      </div>
      {rows.map((row) => (
        <div class="row" data-row={row}>
          <div class="pin">
            {`row ${row} `}
            <PinLevel />
          </div>
          <div class="wire" />
          {columns.map((column) => (
            <label class="key" data-column={column}>
              <input
                type="checkbox"
                aria-label={`key at row ${row}, col ${column}`}
                checked={
                  (row === 1 && (column === 1 || column === 2)) ||
                  (row === 3 && column === 2)
                }
              />
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}
