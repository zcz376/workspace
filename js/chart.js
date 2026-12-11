(function (global) {
  'use strict';
  const WB = global.WB || (global.WB = {});

  function fmt(n) {
    if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '万';
    return String(n);
  }

  function horizontalBar(items, options) {
    options = options || {};
    const height = options.height || 240;
    const width = options.width || 640;
    const labelW = options.labelWidth || 130;
    const padTop = 12;
    const padBottom = 16;
    const padRight = 66;
    const plotW = Math.max(40, width - labelW - padRight);
    const plotH = Math.max(20, height - padTop - padBottom);
    const rows = items.length;
    const rowH = plotH / Math.max(rows, 1);
    const barH = Math.max(10, Math.min(26, rowH * 0.58));
    const max = Math.max.apply(null, items.map(function (i) { return i.value; }).concat([1]));
    const U = WB.utils;
    let parts = [];

    [0, 0.5, 1].forEach(function (ratio) {
      const x = labelW + plotW * ratio;
      parts.push('<line class="chart-grid" x1="' + x + '" y1="' + padTop + '" x2="' + x + '" y2="' + (padTop + plotH) + '"></line>');
      parts.push('<text class="chart-axis" x="' + x + '" y="' + (padTop + plotH + 12) + '" text-anchor="middle">' + fmt(max * ratio) + '</text>');
    });

    items.forEach(function (item, i) {
      const cy = padTop + rowH * i + rowH / 2;
      const w = Math.max(2, plotW * (item.value / max));
      const label = String(item.label || '');
      const short = label.length > 9 ? label.slice(0, 8) + '…' : label;
      parts.push('<text class="chart-label" x="' + (labelW - 8) + '" y="' + cy + '" text-anchor="end" dominant-baseline="central">' + U.esc(short) + '</text>');
      parts.push('<rect class="chart-bar" x="' + labelW + '" y="' + (cy - barH / 2) + '" width="' + w + '" height="' + barH + '" rx="4"><title>' + U.esc(label) + '：' + fmt(item.value) + '</title></rect>');
      parts.push('<text class="chart-value" x="' + (labelW + w + 6) + '" y="' + cy + '" dominant-baseline="central">' + fmt(item.value) + '</text>');
    });

    return '<svg class="chart-svg" viewBox="0 0 ' + width + ' ' + height + '" width="100%" height="' + height + '" role="img" aria-label="数据统计柱状图">' + parts.join('') + '</svg>';
  }

  function summary(items) {
    if (!items.length) return '';
    const U = WB.utils;
    const total = items.reduce(function (a, b) { return a + b.value; }, 0);
    const avg = Math.round(total / items.length);
    const best = items.reduce(function (a, b) { return b.value > a.value ? b : a; });
    return '<div class="chart-summary">' +
      '<div><span>条数</span><b>' + items.length + '</b></div>' +
      '<div><span>总计</span><b>' + fmt(total) + '</b></div>' +
      '<div><span>平均</span><b>' + fmt(avg) + '</b></div>' +
      '<div><span>最高</span><b>' + U.esc(best.label) + '</b></div>' +
      '</div>';
  }

  WB.chart = { horizontalBar, fmt, summary };
})(typeof window !== 'undefined' ? window : globalThis);
