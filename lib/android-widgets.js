const fs = require('node:fs');
const path = require('node:path');

const WIDGET_RECEIVERS_XML = `        <receiver
            android:name="com.hassana.app.PrayerWidgetProvider"
            android:exported="true"
            android:label="@string/widget_prayer_label">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="com.hassana.app.ACTION_REFRESH_PRAYER" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_prayer_info" />
        </receiver>
        <receiver
            android:name="com.hassana.app.CalendarWidgetProvider"
            android:exported="true"
            android:label="@string/widget_calendar_label">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="com.hassana.app.ACTION_REFRESH_CALENDAR" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_calendar_info" />
        </receiver>
        <receiver
            android:name="com.hassana.app.DuaWidgetProvider"
            android:exported="true"
            android:label="@string/widget_dua_label">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="com.hassana.app.ACTION_NEXT_DUA" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_dua_info" />
        </receiver>
        <receiver
            android:name="com.hassana.app.AdhkarWidgetProvider"
            android:exported="true"
            android:label="@string/widget_adhkar_label">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="com.hassana.app.ACTION_REFRESH_ADHKAR" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_adhkar_info" />
        </receiver>`;

function patchAndroidManifestWidgets(xml) {
  if (typeof xml !== 'string' || !xml.trim()) return xml;
  let next = xml.replace(
    /\s*<receiver\b[\s\S]*?(?:PrayerWidgetProvider|CalendarWidgetProvider|DuaWidgetProvider|AdhkarWidgetProvider)[\s\S]*?<\/receiver>/g,
    ''
  );
  if (next.includes('</application>')) {
    next = next.replace('</application>', `${WIDGET_RECEIVERS_XML}\n    </application>`);
  }
  return next;
}

function getWidgetStringsXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="widget_prayer_label">حسنة – الصلاة القادمة</string>
    <string name="widget_prayer_description">يعرض الصلاة القادمة ووقتها مع عدّ تنازلي مباشر بهوية حسنة.</string>
    <string name="widget_calendar_label">حسنة – التقويم الهجري</string>
    <string name="widget_calendar_description">يعرض الشهر الهجري كاملًا مع تمييز اليوم والأيام البيض والمناسبات القادمة.</string>
    <string name="widget_dua_label">حسنة – دعاء عشوائي</string>
    <string name="widget_dua_description">يعرض دعاءً مختارًا متجددًا مع إمكانية تغييره بضغطة واحدة.</string>
    <string name="widget_adhkar_label">حسنة – ابدأ أذكارك</string>
    <string name="widget_adhkar_description">اختصار سريع يفتح أذكارك اليومية مباشرة بضغطة واحدة.</string>
</resources>
`;
}

function getWidgetDimensXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <dimen name="widget_corner_radius">20dp</dimen>
    <dimen name="widget_border_width">1dp</dimen>
    <dimen name="widget_padding_h">16dp</dimen>
    <dimen name="widget_padding_v">14dp</dimen>
    <dimen name="widget_badge_padding_h">11dp</dimen>
    <dimen name="widget_badge_padding_v">5dp</dimen>
    <dimen name="widget_inner_radius">14dp</dimen>
</resources>
`;
}

function getWidgetStylesXml() {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="HassanaWidgetCard">
        <item name="android:layoutDirection">rtl</item>
        <item name="android:orientation">vertical</item>
        <item name="android:paddingLeft">@dimen/widget_padding_h</item>
        <item name="android:paddingTop">@dimen/widget_padding_v</item>
        <item name="android:paddingRight">@dimen/widget_padding_h</item>
        <item name="android:paddingBottom">@dimen/widget_padding_v</item>
    </style>

    <style name="HassanaWidgetBadge">
        <item name="android:gravity">center_vertical</item>
        <item name="android:orientation">horizontal</item>
        <item name="android:paddingLeft">@dimen/widget_badge_padding_h</item>
        <item name="android:paddingTop">@dimen/widget_badge_padding_v</item>
        <item name="android:paddingRight">@dimen/widget_badge_padding_h</item>
        <item name="android:paddingBottom">@dimen/widget_badge_padding_v</item>
    </style>

    <style name="HassanaWidgetActionCircle">
        <item name="android:layout_width">32dp</item>
        <item name="android:layout_height">32dp</item>
        <item name="android:padding">7dp</item>
        <item name="android:scaleType">centerInside</item>
    </style>

    <style name="HassanaWidgetCalWeekday">
        <item name="android:layout_width">0dp</item>
        <item name="android:layout_height">wrap_content</item>
        <item name="android:layout_weight">1</item>
        <item name="android:gravity">center</item>
        <item name="android:fontFamily">@font/ibm_plex_sans_arabic_medium</item>
        <item name="android:textSize">10.5sp</item>
    </style>

    <style name="HassanaWidgetCalHijri">
        <item name="android:layout_width">wrap_content</item>
        <item name="android:layout_height">wrap_content</item>
        <item name="android:fontFamily">@font/alexandria_medium</item>
        <item name="android:includeFontPadding">false</item>
        <item name="android:textSize">11.5sp</item>
    </style>

    <style name="HassanaWidgetCalGreg">
        <item name="android:layout_width">wrap_content</item>
        <item name="android:layout_height">wrap_content</item>
        <item name="android:fontFamily">@font/ibm_plex_sans_arabic_regular</item>
        <item name="android:includeFontPadding">false</item>
        <item name="android:textSize">8.5sp</item>
    </style>
</resources>
`;
}

function getWidgetColorsLight() {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="widget_text_primary">#202B27</color>
    <color name="widget_text_muted">#5E6F65</color>
    <color name="widget_text_accent">#82693A</color>
    <color name="widget_badge_text">#82693A</color>
    <color name="widget_cta_text">#F1ECD9</color>
    <color name="widget_border">#E7E5D9</color>
    <color name="widget_dot_fast">#1B5143</color>
    <color name="widget_dot_event">#5E6F65</color>
    <color name="widget_dot_gold">#82693A</color>
</resources>
`;
}

function getWidgetColorsDark() {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="widget_text_primary">#F1F0E6</color>
    <color name="widget_text_muted">#9DB3A8</color>
    <color name="widget_text_accent">#B89A62</color>
    <color name="widget_badge_text">#B89A62</color>
    <color name="widget_cta_text">#B89A62</color>
    <color name="widget_border">#4A5A54</color>
    <color name="widget_dot_fast">#2F8F74</color>
    <color name="widget_dot_event">#9DB3A8</color>
    <color name="widget_dot_gold">#B89A62</color>
</resources>
`;
}

function getWidgetDrawablesLight() {
  return {
    'widget_bg_card.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient
        android:angle="135"
        android:startColor="#FFFFFF"
        android:centerColor="#F7F6F0"
        android:endColor="#EFECE0" />
    <corners android:radius="@dimen/widget_corner_radius" />
    <stroke
        android:width="@dimen/widget_border_width"
        android:color="#E7E5D9" />
</shape>
`,
    'widget_bg_badge.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#1FB49A63" />
    <corners android:radius="99dp" />
    <stroke
        android:width="@dimen/widget_border_width"
        android:color="#5982693A" />
</shape>
`,
    'widget_btn_circle.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F2EFE6" />
    <corners android:radius="99dp" />
    <stroke
        android:width="@dimen/widget_border_width"
        android:color="#E7E5D9" />
</shape>
`,
    'widget_btn_primary.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#123C32" />
    <corners android:radius="99dp" />
    <stroke
        android:width="@dimen/widget_border_width"
        android:color="#1B5143" />
</shape>
`,
    'widget_countdown_box.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F2EFE6" />
    <corners android:radius="@dimen/widget_inner_radius" />
    <stroke
        android:width="@dimen/widget_border_width"
        android:color="#E7E5D9" />
</shape>
`,
    'widget_cal_event_bg.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F2EFE6" />
    <corners android:radius="16dp" />
    <stroke
        android:width="@dimen/widget_border_width"
        android:color="#E7E5D9" />
</shape>
`,
    'widget_cal_today.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#00000000" />
    <corners android:radius="10dp" />
    <stroke
        android:width="1.5dp"
        android:color="#82693A" />
</shape>
`,
    'widget_cal_ring.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#00000000" />
    <stroke
        android:width="1.2dp"
        android:color="#82693A" />
</shape>
`,
    'widget_cal_dot_fast.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#1B5143" />
    <size android:width="4dp" android:height="4dp" />
</shape>
`,
    'widget_cal_dot_event.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#5E6F65" />
    <size android:width="4dp" android:height="4dp" />
</shape>
`,
    'widget_cal_dot_gold.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#82693A" />
    <size android:width="4dp" android:height="4dp" />
</shape>
`,
    'ic_widget_dhikr.xml': `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="16dp"
    android:height="16dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#00000000"
        android:strokeColor="#82693A"
        android:strokeWidth="2"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M3,17H21M7,17a5,5 0 0,1 10,0M12,5V8M5.8,9.5l2.1,2.1M18.2,9.5l-2.1,2.1" />
</vector>
`,
    'ic_widget_prayer.xml': `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="16dp"
    android:height="16dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#82693A"
        android:pathData="M14.5,3.2C9.7,3.8 6,7.9 6,12.8c0,5.3 4.3,9.6 9.6,9.6c1.9,0 3.7,-0.6 5.2,-1.6c-4,-0.3 -7.2,-3.6 -7.2,-7.7c0,-3.6 2.5,-6.6 5.8,-7.5C17.9,3.9 16.3,3 14.5,3.2z" />
</vector>
`,
    'ic_widget_spark.xml': `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="16dp"
    android:height="16dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#82693A"
        android:pathData="M12,2.5l1.9,5.6L19.5,10l-5.6,1.9L12,17.5l-1.9,-5.6L4.5,10l5.6,-1.9z" />
</vector>
`,
    'ic_widget_refresh.xml': `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="18dp"
    android:height="18dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#00000000"
        android:strokeColor="#82693A"
        android:strokeWidth="2"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M20,12a8,8 0 1,1 -2.3,-5.6M20,4v5h-5" />
</vector>
`,
    'ic_widget_book.xml': `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="18dp"
    android:height="18dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#00000000"
        android:strokeColor="#F1ECD9"
        android:strokeWidth="1.9"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M12,6.5C10.3,5.2 7.6,4.6 3.5,4.6v12.9c4.1,0 6.8,0.6 8.5,1.9M12,6.5c1.7,-1.3 4.4,-1.9 8.5,-1.9v12.9c-4.1,0 -6.8,0.6 -8.5,1.9M12,6.5v12.9" />
</vector>
`,
  };
}

function getWidgetDrawablesDark() {
  return {
    'widget_bg_card.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient
        android:angle="135"
        android:startColor="#36423F"
        android:centerColor="#1F3429"
        android:endColor="#10261F" />
    <corners android:radius="@dimen/widget_corner_radius" />
    <stroke
        android:width="@dimen/widget_border_width"
        android:color="#4A5A54" />
</shape>
`,
    'widget_bg_badge.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#24B89A62" />
    <corners android:radius="99dp" />
    <stroke
        android:width="@dimen/widget_border_width"
        android:color="#59B89A62" />
</shape>
`,
    'widget_btn_circle.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#253730" />
    <corners android:radius="99dp" />
    <stroke
        android:width="@dimen/widget_border_width"
        android:color="#4A5A54" />
</shape>
`,
    'widget_btn_primary.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#253730" />
    <corners android:radius="99dp" />
    <stroke
        android:width="@dimen/widget_border_width"
        android:color="#4A5A54" />
</shape>
`,
    'widget_countdown_box.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#253730" />
    <corners android:radius="@dimen/widget_inner_radius" />
    <stroke
        android:width="@dimen/widget_border_width"
        android:color="#4A5A54" />
</shape>
`,
    'widget_cal_event_bg.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#253730" />
    <corners android:radius="16dp" />
    <stroke
        android:width="@dimen/widget_border_width"
        android:color="#4A5A54" />
</shape>
`,
    'widget_cal_today.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#00000000" />
    <corners android:radius="10dp" />
    <stroke
        android:width="1.5dp"
        android:color="#B89A62" />
</shape>
`,
    'widget_cal_ring.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#00000000" />
    <stroke
        android:width="1.2dp"
        android:color="#B89A62" />
</shape>
`,
    'widget_cal_dot_fast.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#2F8F74" />
    <size android:width="4dp" android:height="4dp" />
</shape>
`,
    'widget_cal_dot_event.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#9DB3A8" />
    <size android:width="4dp" android:height="4dp" />
</shape>
`,
    'widget_cal_dot_gold.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
    <solid android:color="#B89A62" />
    <size android:width="4dp" android:height="4dp" />
</shape>
`,
    'ic_widget_dhikr.xml': `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="16dp"
    android:height="16dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#00000000"
        android:strokeColor="#B89A62"
        android:strokeWidth="2"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M3,17H21M7,17a5,5 0 0,1 10,0M12,5V8M5.8,9.5l2.1,2.1M18.2,9.5l-2.1,2.1" />
</vector>
`,
    'ic_widget_prayer.xml': `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="16dp"
    android:height="16dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#B89A62"
        android:pathData="M14.5,3.2C9.7,3.8 6,7.9 6,12.8c0,5.3 4.3,9.6 9.6,9.6c1.9,0 3.7,-0.6 5.2,-1.6c-4,-0.3 -7.2,-3.6 -7.2,-7.7c0,-3.6 2.5,-6.6 5.8,-7.5C17.9,3.9 16.3,3 14.5,3.2z" />
</vector>
`,
    'ic_widget_spark.xml': `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="16dp"
    android:height="16dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#B89A62"
        android:pathData="M12,2.5l1.9,5.6L19.5,10l-5.6,1.9L12,17.5l-1.9,-5.6L4.5,10l5.6,-1.9z" />
</vector>
`,
    'ic_widget_refresh.xml': `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="18dp"
    android:height="18dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#00000000"
        android:strokeColor="#B89A62"
        android:strokeWidth="2"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M20,12a8,8 0 1,1 -2.3,-5.6M20,4v5h-5" />
</vector>
`,
    'ic_widget_book.xml': `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="18dp"
    android:height="18dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#00000000"
        android:strokeColor="#B89A62"
        android:strokeWidth="1.9"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M12,6.5C10.3,5.2 7.6,4.6 3.5,4.6v12.9c4.1,0 6.8,0.6 8.5,1.9M12,6.5c1.7,-1.3 4.4,-1.9 8.5,-1.9v12.9c-4.1,0 -6.8,0.6 -8.5,1.9M12,6.5v12.9" />
</vector>
`,
  };
}

function getWidgetDrawables() {
  return getWidgetDrawablesLight();
}

function themeWidgetLayoutXml(xml, mode) {
  const isDark = mode === 'dark';
  const suffix = isDark ? '_dark' : '_light';
  const palette = isDark
    ? {
        widget_text_primary: '#F1F0E6',
        widget_text_muted: '#9DB3A8',
        widget_text_accent: '#B89A62',
        widget_badge_text: '#B89A62',
        widget_cta_text: '#B89A62',
      }
    : {
        widget_text_primary: '#202B27',
        widget_text_muted: '#5E6F65',
        widget_text_accent: '#82693A',
        widget_badge_text: '#82693A',
        widget_cta_text: '#F1ECD9',
      };

  return xml
    .replace(
      /@drawable\/(widget_bg_card|widget_bg_badge|widget_btn_circle|widget_btn_primary|widget_countdown_box|widget_cal_event_bg|widget_cal_today|widget_cal_ring|widget_cal_dot_fast|widget_cal_dot_event|widget_cal_dot_gold|ic_widget_dhikr|ic_widget_prayer|ic_widget_spark|ic_widget_refresh|ic_widget_book)\b/g,
      `@drawable/$1${suffix}`
    )
    .replace(/\n\s*android:tint="@color\/[^"]+"\s*/g, '\n')
    .replace(/\n\s*android:tintMode="src_in"\s*/g, '\n')
    .replace(/@color\/(widget_text_primary|widget_text_muted|widget_text_accent|widget_badge_text|widget_cta_text)\b/g, (_, key) => palette[key]);
}

function buildCalendarGridXml(isPreview) {
  // Dec 2026 / Rajab 1448 sample matching reference preview: 1 Rajab = Thu (col 4 -> index 4)
  const previewSample = new Map();
  if (isPreview) {
    // 1 Rajab 1448 = 10 Dec 2026 (Thu -> row 0 col 4)
    const gDays = [
      10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24,
      25, 26, 27, 28, 29, 30, 31, 1, 2, 3, 4, 5, 6, 7, 8,
    ];
    for (let h = 1; h <= 30; h++) {
      const idx = 3 + h;
      previewSample.set(idx, {
        hd: String(h),
        gd: String(gDays[h - 1]),
        today: h === 7,
        dot: (h === 13 || h === 14 || h === 15) ? 'fast' : (h === 27 ? 'event' : ''),
      });
    }
  }

  const rows = [];
  for (let r = 0; r < 6; r++) {
    const cells = [];
    for (let c = 0; c < 7; c++) {
      const i = r * 7 + c;
      const sample = previewSample.get(i);
      const outlineVis = sample && sample.today ? 'visible' : 'gone';
      const dotVis = sample && sample.dot ? 'visible' : 'invisible';
      const dotDrawable = sample && sample.dot === 'event' ? '@drawable/widget_cal_dot_event' : '@drawable/widget_cal_dot_fast';
      const hdText = sample ? sample.hd : '';
      const gdText = sample ? sample.gd : '';
      cells.push(`            <FrameLayout
                android:id="@+id/cal_cell_${i}"
                android:layout_width="0dp"
                android:layout_height="match_parent"
                android:layout_weight="1"
                android:padding="1dp">

                <ImageView
                    android:id="@+id/cal_outline_${i}"
                    android:layout_width="match_parent"
                    android:layout_height="match_parent"
                    android:contentDescription="@null"
                    android:src="@drawable/widget_cal_today"
                    android:visibility="${outlineVis}" />

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="match_parent"
                    android:gravity="center"
                    android:orientation="vertical">

                    <TextView
                        android:id="@+id/cal_hd_${i}"
                        style="@style/HassanaWidgetCalHijri"
                        android:text="${hdText}"
                        android:textColor="@color/widget_text_primary" />

                    <TextView
                        android:id="@+id/cal_gd_${i}"
                        style="@style/HassanaWidgetCalGreg"
                        android:text="${gdText}"
                        android:textColor="@color/widget_text_muted" />

                    <ImageView
                        android:id="@+id/cal_dot_${i}"
                        android:layout_width="4dp"
                        android:layout_height="4dp"
                        android:layout_marginTop="1dp"
                        android:contentDescription="@null"
                        android:src="${dotDrawable}"
                        android:visibility="${dotVis}" />
                </LinearLayout>
            </FrameLayout>`);
    }
    const rowVis = (isPreview && r === 5) ? '\n        android:visibility="gone"' : '';
    rows.push(`        <LinearLayout
            android:id="@+id/widget_cal_row_${r}"
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"${rowVis}
            android:gravity="center_vertical"
            android:orientation="horizontal">
${cells.join('\n')}
        </LinearLayout>`);
  }
  const imgVis = isPreview ? 'gone' : 'visible';
  const rowsVis = isPreview ? 'visible' : 'gone';
  return `        <ImageView
            android:id="@+id/widget_cal_grid_img"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:contentDescription="@null"
            android:scaleType="fitCenter"
            android:visibility="${imgVis}" />

        <LinearLayout
            android:id="@+id/widget_cal_rows"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:orientation="vertical"
            android:visibility="${rowsVis}">
${rows.join('\n')}
        </LinearLayout>`;
}

function getWidgetLayouts() {
  const prayerBase = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_prayer_root"
    style="@style/HassanaWidgetCard"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_card"
    android:gravity="center_vertical">

    <LinearLayout
        android:id="@+id/widget_prayer_content"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:gravity="center_vertical|start"
            android:orientation="vertical">

            <ImageView
                android:id="@+id/widget_prayer_badge_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_gravity="start"
                android:adjustViewBounds="true"
                android:contentDescription="الصلاة القادمة"
                android:tint="@color/widget_text_accent"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_prayer_badge"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:fontFamily="@font/ibm_plex_sans_arabic_medium"
                android:text="الصلاة القادمة"
                android:textColor="@color/widget_text_accent"
                android:textDirection="rtl"
                android:textSize="12sp" />

            <ImageView
                android:id="@+id/widget_prayer_name_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_gravity="start"
                android:layout_marginTop="2dp"
                android:adjustViewBounds="true"
                android:contentDescription="@null"
                android:tint="@color/widget_text_primary"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_prayer_name"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:fontFamily="@font/alexandria_semibold"
                android:text="الظهر"
                android:textColor="@color/widget_text_primary"
                android:textDirection="rtl"
                android:textSize="26sp" />

            <ImageView
                android:id="@+id/widget_prayer_time_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_gravity="start"
                android:layout_marginTop="3dp"
                android:adjustViewBounds="true"
                android:contentDescription="@null"
                android:tint="@color/widget_text_primary"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_prayer_time"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="3dp"
                android:fontFamily="@font/ibm_plex_sans_arabic_medium"
                android:text="عند 12:45"
                android:textColor="@color/widget_text_primary"
                android:textDirection="rtl"
                android:textSize="13.5sp" />
        </LinearLayout>

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="14dp"
            android:gravity="center"
            android:orientation="vertical">

            <Chronometer
                android:id="@+id/widget_prayer_countdown"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:fontFamily="@font/alexandria_semibold"
                android:textColor="@color/widget_text_primary"
                android:textSize="28sp"
                android:visibility="gone" />

            <ImageView
                android:id="@+id/widget_prayer_countdown_fallback_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_gravity="center_horizontal"
                android:adjustViewBounds="true"
                android:contentDescription="@null"
                android:tint="@color/widget_text_primary"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_prayer_countdown_fallback"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:fontFamily="@font/alexandria_medium"
                android:text="00:48"
                android:textColor="@color/widget_text_primary"
                android:textSize="28sp"
                android:visibility="visible" />

            <ImageView
                android:id="@+id/widget_prayer_countdown_label_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_gravity="center_horizontal"
                android:layout_marginTop="4dp"
                android:adjustViewBounds="true"
                android:contentDescription="متبقي"
                android:tint="@color/widget_text_muted"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_prayer_countdown_label"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="4dp"
                android:fontFamily="@font/ibm_plex_sans_arabic_regular"
                android:text="متبقي"
                android:textColor="@color/widget_text_muted"
                android:textSize="12sp" />
        </LinearLayout>
    </LinearLayout>

    <LinearLayout
        android:id="@+id/widget_prayer_empty"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:gravity="center_vertical"
        android:orientation="vertical"
        android:visibility="gone">

        <ImageView
            android:id="@+id/widget_prayer_empty_title_img"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_gravity="start"
            android:adjustViewBounds="true"
            android:contentDescription="@null"
            android:tint="@color/widget_text_primary"
            android:tintMode="src_in"
            android:visibility="gone" />

        <TextView
            android:id="@+id/widget_prayer_empty_title"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:fontFamily="@font/ibm_plex_sans_arabic_medium"
            android:text="حدّد موقعك داخل حسنة لعرض الصلاة القادمة والعدّ التنازلي."
            android:textColor="@color/widget_text_primary"
            android:textDirection="rtl"
            android:textSize="13sp" />

        <ImageView
            android:id="@+id/widget_prayer_empty_cta_img"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_gravity="start"
            android:layout_marginTop="6dp"
            android:adjustViewBounds="true"
            android:contentDescription="@null"
            android:tint="@color/widget_text_accent"
            android:tintMode="src_in"
            android:visibility="gone" />

        <TextView
            android:id="@+id/widget_prayer_empty_cta"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="6dp"
            android:fontFamily="@font/alexandria_medium"
            android:text="اضغط لفتح التطبيق وتحديد الموقع"
            android:textColor="@color/widget_text_accent"
            android:textDirection="rtl"
            android:textSize="12sp" />
    </LinearLayout>
</LinearLayout>
`;
  const prayerPreviewBase = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    style="@style/HassanaWidgetCard"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_card"
    android:gravity="center_vertical">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:gravity="center_vertical|start"
            android:orientation="vertical">

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:fontFamily="@font/ibm_plex_sans_arabic_medium"
                android:text="الصلاة القادمة"
                android:textColor="@color/widget_text_accent"
                android:textDirection="rtl"
                android:textSize="12sp" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:fontFamily="@font/alexandria_medium"
                android:text="الظهر"
                android:textColor="@color/widget_text_primary"
                android:textDirection="rtl"
                android:textSize="26sp" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="3dp"
                android:fontFamily="@font/ibm_plex_sans_arabic_medium"
                android:text="عند 12:45"
                android:textColor="@color/widget_text_primary"
                android:textDirection="rtl"
                android:textSize="13.5sp" />
        </LinearLayout>

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="14dp"
            android:gravity="center"
            android:orientation="vertical">

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:fontFamily="@font/alexandria_medium"
                android:text="00:48"
                android:textColor="@color/widget_text_primary"
                android:textSize="28sp" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="4dp"
                android:fontFamily="@font/ibm_plex_sans_arabic_regular"
                android:text="متبقي"
                android:textColor="@color/widget_text_muted"
                android:textSize="12sp" />
        </LinearLayout>
    </LinearLayout>
</LinearLayout>
`;
  const duaBase = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_dua_root"
    style="@style/HassanaWidgetCard"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_card">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            style="@style/HassanaWidgetBadge"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:background="@drawable/widget_bg_badge">

            <ImageView
                android:layout_width="13dp"
                android:layout_height="13dp"
                android:contentDescription="@null"
                android:src="@drawable/ic_widget_spark" />

            <ImageView
                android:id="@+id/widget_dua_badge_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:adjustViewBounds="true"
                android:contentDescription="حسنة · دعاء"
                android:tint="@color/widget_badge_text"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_dua_badge"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:fontFamily="@font/alexandria_medium"
                android:text="حسنة · دعاء"
                android:textColor="@color/widget_badge_text"
                android:textDirection="rtl"
                android:textSize="11sp" />
        </LinearLayout>

        <TextView
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1" />

        <ImageButton
            android:id="@+id/widget_dua_refresh"
            style="@style/HassanaWidgetActionCircle"
            android:background="@drawable/widget_btn_circle"
            android:contentDescription="دعاء آخر"
            android:src="@drawable/ic_widget_refresh" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_marginTop="10dp"
        android:layout_weight="1"
        android:gravity="center_vertical"
        android:orientation="vertical">

        <ImageView
            android:id="@+id/widget_dua_text_img"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_gravity="start"
            android:adjustViewBounds="true"
            android:contentDescription="@null"
            android:tint="@color/widget_text_primary"
            android:tintMode="src_in"
            android:visibility="gone" />

        <TextView
            android:id="@+id/widget_dua_text"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:ellipsize="end"
            android:fontFamily="@font/ibm_plex_sans_arabic_medium"
            android:lineSpacingMultiplier="1.32"
            android:maxLines="4"
            android:text="اللهم إني أسألك الهدى والتقى والعفاف والغنى"
            android:textColor="@color/widget_text_primary"
            android:textDirection="rtl"
            android:textSize="14.5sp" />

        <ImageView
            android:id="@+id/widget_dua_source_img"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_gravity="start"
            android:layout_marginTop="6dp"
            android:adjustViewBounds="true"
            android:contentDescription="@null"
            android:tint="@color/widget_text_accent"
            android:tintMode="src_in"
            android:visibility="gone" />

        <TextView
            android:id="@+id/widget_dua_source"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="6dp"
            android:ellipsize="end"
            android:fontFamily="@font/ibm_plex_sans_arabic_medium"
            android:maxLines="1"
            android:text="صحيح مسلم"
            android:textColor="@color/widget_text_accent"
            android:textDirection="rtl"
            android:textSize="11.5sp" />
    </LinearLayout>
</LinearLayout>
`;
  const adhkarBase = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_adhkar_root"
    style="@style/HassanaWidgetCard"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_card">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            style="@style/HassanaWidgetBadge"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:background="@drawable/widget_bg_badge">

            <ImageView
                android:layout_width="13dp"
                android:layout_height="13dp"
                android:contentDescription="@null"
                android:src="@drawable/ic_widget_dhikr" />

            <ImageView
                android:id="@+id/widget_adhkar_eyebrow_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:adjustViewBounds="true"
                android:contentDescription="@null"
                android:tint="@color/widget_badge_text"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_adhkar_eyebrow"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:ellipsize="end"
                android:fontFamily="@font/alexandria_medium"
                android:maxLines="1"
                android:text="حسنة · أذكار المساء"
                android:textColor="@color/widget_badge_text"
                android:textDirection="rtl"
                android:textSize="11sp" />
        </LinearLayout>

        <TextView
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1" />

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:background="@drawable/widget_btn_primary"
            android:gravity="center"
            android:orientation="horizontal"
            android:paddingLeft="12dp"
            android:paddingTop="6dp"
            android:paddingRight="12dp"
            android:paddingBottom="6dp">

            <ImageView
                android:layout_width="15dp"
                android:layout_height="15dp"
                android:contentDescription="@null"
                android:src="@drawable/ic_widget_book" />

            <ImageView
                android:id="@+id/widget_adhkar_cta_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:adjustViewBounds="true"
                android:contentDescription="أذكاري"
                android:tint="@color/widget_cta_text"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_adhkar_cta"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:fontFamily="@font/alexandria_semibold"
                android:text="أذكاري"
                android:textColor="@color/widget_cta_text"
                android:textDirection="rtl"
                android:textSize="12sp" />
        </LinearLayout>
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_marginTop="10dp"
        android:layout_weight="1"
        android:gravity="center"
        android:orientation="vertical">

        <ImageView
            android:id="@+id/widget_adhkar_title_img"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_gravity="center_horizontal"
            android:adjustViewBounds="true"
            android:contentDescription="@null"
            android:tint="@color/widget_text_primary"
            android:tintMode="src_in"
            android:visibility="gone" />

        <TextView
            android:id="@+id/widget_adhkar_title"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:fontFamily="@font/alexandria_semibold"
            android:gravity="center_horizontal"
            android:text="ابدأ أذكارك"
            android:textColor="@color/widget_text_primary"
            android:textDirection="rtl"
            android:textSize="19sp" />

        <ImageView
            android:id="@+id/widget_adhkar_sub_img"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_gravity="center_horizontal"
            android:layout_marginTop="4dp"
            android:adjustViewBounds="true"
            android:contentDescription="@null"
            android:tint="@color/widget_text_muted"
            android:tintMode="src_in"
            android:visibility="gone" />

        <TextView
            android:id="@+id/widget_adhkar_sub"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="4dp"
            android:ellipsize="end"
            android:fontFamily="@font/amiri_quran"
            android:gravity="center_horizontal"
            android:lineSpacingMultiplier="1.2"
            android:maxLines="2"
            android:text="أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ"
            android:textColor="@color/widget_text_muted"
            android:textDirection="rtl"
            android:textSize="14sp" />
    </LinearLayout>
</LinearLayout>
`;

  function buildCalendarXml(isPreview) {
    return `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_cal_root"
    style="@style/HassanaWidgetCard"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_card">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:gravity="center_vertical"
            android:orientation="horizontal">

            <ImageView
                android:id="@+id/widget_cal_hijri_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:adjustViewBounds="true"
                android:contentDescription="@null"
                android:tint="@color/widget_text_primary"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_cal_hijri"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:fontFamily="@font/alexandria_semibold"
                android:text="7 رجب"
                android:textColor="@color/widget_text_primary"
                android:textDirection="rtl"
                android:textSize="19sp" />

            <ImageView
                android:id="@+id/widget_cal_year_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="6dp"
                android:adjustViewBounds="true"
                android:contentDescription="@null"
                android:tint="@color/widget_text_accent"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_cal_year"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="6dp"
                android:fontFamily="@font/ibm_plex_sans_arabic_medium"
                android:text="1448 هـ"
                android:textColor="@color/widget_text_accent"
                android:textDirection="rtl"
                android:textSize="12sp" />
        </LinearLayout>

        <TextView
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1" />

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:gravity="end"
            android:orientation="vertical">

            <ImageView
                android:id="@+id/widget_cal_weekday_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_gravity="end"
                android:adjustViewBounds="true"
                android:contentDescription="@null"
                android:tint="@color/widget_text_primary"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_cal_weekday"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:fontFamily="@font/alexandria_medium"
                android:gravity="end"
                android:text="الأربعاء"
                android:textColor="@color/widget_text_primary"
                android:textDirection="rtl"
                android:textSize="12sp" />

            <ImageView
                android:id="@+id/widget_cal_greg_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_gravity="end"
                android:adjustViewBounds="true"
                android:contentDescription="@null"
                android:tint="@color/widget_text_muted"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_cal_greg"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:fontFamily="@font/ibm_plex_sans_arabic_regular"
                android:gravity="end"
                android:text="16 ديسمبر 2026"
                android:textColor="@color/widget_text_muted"
                android:textDirection="rtl"
                android:textSize="10.5sp" />
        </LinearLayout>
    </LinearLayout>

    <LinearLayout
        android:id="@+id/widget_cal_weekdays"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="6dp"
        android:layout_marginBottom="3dp"
        android:orientation="horizontal"
        android:visibility="${isPreview ? 'visible' : 'gone'}">
        <TextView style="@style/HassanaWidgetCalWeekday" android:text="ح" android:textColor="@color/widget_text_muted" />
        <TextView style="@style/HassanaWidgetCalWeekday" android:text="ن" android:textColor="@color/widget_text_muted" />
        <TextView style="@style/HassanaWidgetCalWeekday" android:text="ث" android:textColor="@color/widget_text_muted" />
        <TextView style="@style/HassanaWidgetCalWeekday" android:text="ر" android:textColor="@color/widget_text_muted" />
        <TextView style="@style/HassanaWidgetCalWeekday" android:text="خ" android:textColor="@color/widget_text_muted" />
        <TextView style="@style/HassanaWidgetCalWeekday" android:text="ج" android:textColor="@color/widget_text_muted" />
        <TextView style="@style/HassanaWidgetCalWeekday" android:text="س" android:textColor="@color/widget_text_muted" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/widget_cal_grid"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_marginTop="4dp"
        android:layout_weight="1"
        android:orientation="vertical">
${buildCalendarGridXml(isPreview)}
    </LinearLayout>

    <LinearLayout
        android:id="@+id/widget_cal_footer"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="4dp"
        android:background="@drawable/widget_cal_event_bg"
        android:gravity="center_vertical"
        android:orientation="horizontal"
        android:paddingLeft="12dp"
        android:paddingTop="6dp"
        android:paddingRight="12dp"
        android:paddingBottom="6dp">

        <ImageView
            android:id="@+id/widget_cal_event_dot"
            android:layout_width="7dp"
            android:layout_height="7dp"
            android:contentDescription="@null"
            android:scaleType="fitCenter"
            android:src="@drawable/widget_cal_dot_fast" />

        <ImageView
            android:id="@+id/widget_cal_event_name_img"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="7dp"
            android:adjustViewBounds="true"
            android:contentDescription="@null"
            android:tint="@color/widget_text_primary"
            android:tintMode="src_in"
            android:visibility="gone" />

        <TextView
            android:id="@+id/widget_cal_event_name"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_marginStart="7dp"
            android:layout_weight="1"
            android:ellipsize="end"
            android:fontFamily="@font/alexandria_medium"
            android:maxLines="1"
            android:text="صيام الأيام البيض"
            android:textColor="@color/widget_text_primary"
            android:textDirection="rtl"
            android:textSize="11.5sp" />

        <ImageView
            android:id="@+id/widget_cal_event_rem_img"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="8dp"
            android:adjustViewBounds="true"
            android:contentDescription="@null"
            android:tint="@color/widget_text_accent"
            android:tintMode="src_in"
            android:visibility="gone" />

        <TextView
            android:id="@+id/widget_cal_event_rem"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="8dp"
            android:fontFamily="@font/alexandria_medium"
            android:text="بعد 6 أيام"
            android:textColor="@color/widget_text_accent"
            android:textDirection="rtl"
            android:textSize="11.5sp" />
    </LinearLayout>
</LinearLayout>
`;
  }

  const calendarBase = buildCalendarXml(false);
  const calendarPreview = buildCalendarXml(true);

  return {
    'widget_prayer.xml': prayerBase,
    'widget_prayer_light.xml': themeWidgetLayoutXml(prayerBase, 'light'),
    'widget_prayer_dark.xml': themeWidgetLayoutXml(prayerBase, 'dark'),
    'widget_prayer_preview.xml': prayerPreviewBase,
    'widget_calendar.xml': calendarBase,
    'widget_calendar_light.xml': themeWidgetLayoutXml(calendarBase, 'light'),
    'widget_calendar_dark.xml': themeWidgetLayoutXml(calendarBase, 'dark'),
    'widget_calendar_preview.xml': calendarPreview,
    'widget_dua.xml': duaBase,
    'widget_dua_light.xml': themeWidgetLayoutXml(duaBase, 'light'),
    'widget_dua_dark.xml': themeWidgetLayoutXml(duaBase, 'dark'),
    'widget_adhkar.xml': adhkarBase,
    'widget_adhkar_light.xml': themeWidgetLayoutXml(adhkarBase, 'light'),
    'widget_adhkar_dark.xml': themeWidgetLayoutXml(adhkarBase, 'dark'),
  };
}

function getWidgetProviderInfos() {
  return {
    'widget_prayer_info.xml': `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/widget_prayer_description"
    android:initialLayout="@layout/widget_prayer"
    android:previewImage="@mipmap/ic_launcher"
    android:previewLayout="@layout/widget_prayer_preview"
    android:minWidth="250dp"
    android:minHeight="110dp"
    android:minResizeWidth="180dp"
    android:minResizeHeight="90dp"
    android:targetCellWidth="4"
    android:targetCellHeight="2"
    android:resizeMode="horizontal|vertical"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />
`,
    'widget_calendar_info.xml': `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/widget_calendar_description"
    android:initialLayout="@layout/widget_calendar"
    android:previewImage="@mipmap/ic_launcher"
    android:previewLayout="@layout/widget_calendar_preview"
    android:minWidth="250dp"
    android:minHeight="220dp"
    android:minResizeWidth="180dp"
    android:minResizeHeight="180dp"
    android:targetCellWidth="4"
    android:targetCellHeight="3"
    android:resizeMode="horizontal|vertical"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />
`,
    'widget_dua_info.xml': `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/widget_dua_description"
    android:initialLayout="@layout/widget_dua"
    android:previewImage="@mipmap/ic_launcher"
    android:previewLayout="@layout/widget_dua"
    android:minWidth="250dp"
    android:minHeight="110dp"
    android:minResizeWidth="180dp"
    android:minResizeHeight="90dp"
    android:targetCellWidth="4"
    android:targetCellHeight="2"
    android:resizeMode="horizontal|vertical"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />
`,
    'widget_adhkar_info.xml': `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:description="@string/widget_adhkar_description"
    android:initialLayout="@layout/widget_adhkar"
    android:previewImage="@mipmap/ic_launcher"
    android:previewLayout="@layout/widget_adhkar"
    android:minWidth="250dp"
    android:minHeight="110dp"
    android:minResizeWidth="180dp"
    android:minResizeHeight="90dp"
    android:targetCellWidth="4"
    android:targetCellHeight="2"
    android:resizeMode="horizontal|vertical"
    android:updatePeriodMillis="1800000"
    android:widgetCategory="home_screen" />
`,
  };
}

function getJavaSources() {
  return {
    'MainActivity.java': `package com.hassana.app;

import android.content.Intent;
import android.content.res.Configuration;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HassanaWidgetBridgePlugin.class);
        super.onCreate(savedInstanceState);
        handleWidgetIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleWidgetIntent(intent);
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        HassanaWidgetUpdater.updateAll(this);
    }

    private void handleWidgetIntent(Intent intent) {
        if (intent == null) return;
        String target = intent.getStringExtra("hassana_widget_target");
        if (target != null && !target.trim().isEmpty()) {
            HassanaWidgetBridgePlugin.dispatchWidgetLaunch(target.trim());
        }
    }
}
`,
    'HassanaWidgetBridgePlugin.java': `package com.hassana.app;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.location.Address;
import android.location.Geocoder;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;

@CapacitorPlugin(name = "HassanaWidgets")
public class HassanaWidgetBridgePlugin extends Plugin {
    public static final String PREFS_NAME = "hassana_widget_prefs";
    private static volatile String pendingTarget = "";
    private static volatile HassanaWidgetBridgePlugin activeInstance = null;

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    public static void dispatchWidgetLaunch(String target) {
        String clean = target == null ? "" : target.trim();
        if (clean.isEmpty()) return;
        pendingTarget = clean;
        HassanaWidgetBridgePlugin inst = activeInstance;
        if (inst != null && inst.getBridge() != null) {
            try {
                String safe = clean.replace("\\\\", "\\\\\\\\").replace("\\"", "\\\\\\"");
                inst.getBridge().triggerWindowJSEvent("hassanaWidgetLaunch", "{\\"target\\":\\"" + safe + "\\"}");
            } catch (Throwable ignored) {}
        }
    }

    private static boolean optBool(PluginCall call, String key, boolean fallback) {
        Boolean val = call.getBoolean(key);
        return val != null ? val : fallback;
    }

    private static double optDouble(PluginCall call, String key, double fallback) {
        Double val = call.getDouble(key);
        return val != null && !Double.isNaN(val) ? val : fallback;
    }

    private static int optInt(PluginCall call, String key, int fallback) {
        Integer val = call.getInt(key);
        return val != null ? val : fallback;
    }

    private static String optStr(PluginCall call, String key, String fallback) {
        String val = call.getString(key);
        return val != null ? val : fallback;
    }

    private static byte[] decodePngDataUrl(String dataUrl) {
        if (dataUrl == null) return null;
        String trimmed = dataUrl.trim();
        if (trimmed.isEmpty()) return null;
        int commaIdx = trimmed.indexOf(',');
        String b64 = commaIdx >= 0 ? trimmed.substring(commaIdx + 1) : trimmed;
        if (b64.isEmpty()) return null;
        return Base64.decode(b64, Base64.DEFAULT);
    }

    private static String safePngName(String rawName) {
        String cleaned = rawName == null ? "" : rawName.replaceAll("[^A-Za-z0-9._-]", "");
        if (cleaned.isEmpty()) cleaned = "hassana-card.png";
        if (!cleaned.toLowerCase().endsWith(".png")) cleaned = cleaned + ".png";
        return cleaned;
    }

    private static String safeJsonName(String rawName) {
        String cleaned = rawName == null ? "" : rawName.replaceAll("[^A-Za-z0-9._-]", "");
        if (cleaned.isEmpty()) cleaned = "hassana-backup.json";
        if (!cleaned.toLowerCase().endsWith(".json")) cleaned = cleaned + ".json";
        return cleaned;
    }

    @PluginMethod
    public void syncState(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        SharedPreferences.Editor ed = prefs.edit();

        boolean hasLoc = optBool(call, "hasLoc", false);
        ed.putBoolean("has_loc", hasLoc);
        if (hasLoc) {
            double lat = optDouble(call, "lat", 0.0);
            double lng = optDouble(call, "lng", 0.0);
            ed.putString("lat", String.valueOf(lat));
            ed.putString("lng", String.valueOf(lng));
        }
        String locName = optStr(call, "locName", "").trim();
        if (!locName.isEmpty()) {
            ed.putString("loc_name", locName);
        }

        String pmKey = optStr(call, "pmKey", "mwl").trim();
        if (!pmKey.isEmpty()) {
            ed.putString("pm_key", pmKey);
        }

        String appTheme = optStr(call, "appTheme", "").trim().toLowerCase();
        if ("light".equals(appTheme) || "dark".equals(appTheme)) {
            ed.putString("app_theme", appTheme);
        }
        String widgetTheme = optStr(call, "widgetTheme", "").trim().toLowerCase();
        if ("app".equals(widgetTheme) || "system".equals(widgetTheme) || "light".equals(widgetTheme) || "dark".equals(widgetTheme)) {
            ed.putString("widget_theme", widgetTheme);
        }

        int hjo = Math.max(-2, Math.min(2, optInt(call, "hjo", prefs.getInt("hjo", 0))));
        ed.putInt("hjo", hjo);

        ed.putString("progress_day", optStr(call, "dayKey", ""));
        ed.putInt("morning_done", optInt(call, "morningDone", 0));
        ed.putInt("morning_total", optInt(call, "morningTotal", 22));
        ed.putInt("evening_done", optInt(call, "eveningDone", 0));
        ed.putInt("evening_total", optInt(call, "eveningTotal", 22));
        ed.putInt("sleep_done", optInt(call, "sleepDone", 0));
        ed.putInt("sleep_total", optInt(call, "sleepTotal", 8));
        ed.putInt("wake_done", optInt(call, "wakeDone", 0));
        ed.putInt("wake_total", optInt(call, "wakeTotal", 2));
        ed.apply();

        HassanaWidgetUpdater.updateAll(ctx);
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void pinWidget(PluginCall call) {
        Context ctx = getContext();
        String kind = optStr(call, "kind", "").trim().toLowerCase();
        Class<?> cls = null;
        if ("prayer".equals(kind)) cls = PrayerWidgetProvider.class;
        else if ("cal".equals(kind) || "calendar".equals(kind)) cls = CalendarWidgetProvider.class;
        else if ("dua".equals(kind) || "duas".equals(kind)) cls = DuaWidgetProvider.class;
        else if ("adhkar".equals(kind) || "daily".equals(kind)) cls = AdhkarWidgetProvider.class;

        JSObject ret = new JSObject();
        if (cls == null) {
            ret.put("ok", false);
            ret.put("supported", false);
            call.resolve(ret);
            return;
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
                if (mgr != null && mgr.isRequestPinAppWidgetSupported()) {
                    ComponentName cn = new ComponentName(ctx, cls);
                    boolean requested = mgr.requestPinAppWidget(cn, null, null);
                    ret.put("ok", requested);
                    ret.put("supported", true);
                    ret.put("requested", requested);
                    call.resolve(ret);
                    return;
                }
            }
        } catch (Throwable ignored) {}
        ret.put("ok", false);
        ret.put("supported", false);
        call.resolve(ret);
    }

    @PluginMethod
    public void reverseGeocode(PluginCall call) {
        final double lat = optDouble(call, "lat", Double.NaN);
        final double lng = optDouble(call, "lng", Double.NaN);
        if (Double.isNaN(lat) || Double.isNaN(lng)) {
            JSObject empty = new JSObject();
            empty.put("ok", false);
            call.resolve(empty);
            return;
        }
        final Context ctx = getContext();
        new Thread(() -> {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            try {
                if (Geocoder.isPresent()) {
                    Geocoder geocoder = new Geocoder(ctx, new Locale("ar"));
                    List<Address> list = geocoder.getFromLocation(lat, lng, 1);
                    if (list != null && !list.isEmpty()) {
                        Address a = list.get(0);
                        String city = a.getLocality();
                        if (city == null || city.trim().isEmpty()) city = a.getSubAdminArea();
                        String state = a.getAdminArea();
                        String country = a.getCountryName();
                        StringBuilder sb = new StringBuilder();
                        if (city != null && !city.trim().isEmpty()) sb.append(city.trim());
                        String second = (state != null && !state.trim().isEmpty() && !state.trim().equals(city != null ? city.trim() : ""))
                                ? state.trim()
                                : (country != null && !country.trim().isEmpty() && !country.trim().equals(city != null ? city.trim() : "") ? country.trim() : "");
                        if (!second.isEmpty()) {
                            if (sb.length() > 0) sb.append("، ");
                            sb.append(second);
                        }
                        if (sb.length() > 0) {
                            ret.put("ok", true);
                            ret.put("city", city != null ? city.trim() : "");
                            ret.put("state", second);
                            ret.put("country", country != null ? country.trim() : "");
                            ret.put("label", sb.toString());
                        }
                    }
                }
            } catch (Throwable ignored) {}
            call.resolve(ret);
        }).start();
    }

    @PluginMethod
    public void consumeLaunchTarget(PluginCall call) {
        String target = pendingTarget;
        pendingTarget = "";
        JSObject ret = new JSObject();
        ret.put("target", target != null ? target : "");
        call.resolve(ret);
    }

    @PluginMethod
    public void saveCardImage(PluginCall call) {
        try {
            byte[] bytes = decodePngDataUrl(optStr(call, "dataUrl", ""));
            if (bytes == null || bytes.length == 0) {
                call.reject("INVALID_IMAGE");
                return;
            }
            String fileName = safePngName(optStr(call, "filename", "hassana-card.png"));
            Context ctx = getContext();

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = ctx.getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, fileName);
                values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + File.separator + "Hassana");
                values.put(MediaStore.Images.Media.IS_PENDING, 1);

                Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    call.reject("MEDIASTORE_INSERT_FAILED");
                    return;
                }
                try (OutputStream os = resolver.openOutputStream(uri)) {
                    if (os == null) {
                        call.reject("MEDIASTORE_STREAM_FAILED");
                        return;
                    }
                    os.write(bytes);
                    os.flush();
                }
                values.clear();
                values.put(MediaStore.Images.Media.IS_PENDING, 0);
                resolver.update(uri, values, null, null);
                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("savedTo", "Pictures/Hassana");
                call.resolve(ret);
                return;
            }

            File dir = null;
            try {
                File pub = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), "Hassana");
                if (pub.exists() || pub.mkdirs()) {
                    dir = pub;
                }
            } catch (Throwable ignored) {}
            if (dir == null) {
                dir = ctx.getExternalFilesDir(Environment.DIRECTORY_PICTURES);
                if (dir != null && !dir.exists()) dir.mkdirs();
            }
            if (dir == null) {
                call.reject("NO_STORAGE_DIR");
                return;
            }
            File outFile = new File(dir, fileName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(bytes);
                fos.flush();
            }
            MediaScannerConnection.scanFile(ctx, new String[]{outFile.getAbsolutePath()}, new String[]{"image/png"}, null);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("savedTo", outFile.getAbsolutePath());
            call.resolve(ret);
        } catch (Throwable err) {
            call.reject("SAVE_FAILED", err.getMessage());
        }
    }

    @PluginMethod
    public void shareCardImage(PluginCall call) {
        try {
            byte[] bytes = decodePngDataUrl(optStr(call, "dataUrl", ""));
            if (bytes == null || bytes.length == 0) {
                call.reject("INVALID_IMAGE");
                return;
            }
            String fileName = safePngName(optStr(call, "filename", "hassana-card.png"));
            String caption = optStr(call, "text", "");
            Context ctx = getContext();

            File outFile = new File(ctx.getCacheDir(), fileName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(bytes);
                fos.flush();
            }

            Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", outFile);
            Intent shareIntent = new Intent(Intent.ACTION_SEND);
            shareIntent.setType("image/png");
            shareIntent.putExtra(Intent.EXTRA_STREAM, uri);
            if (!caption.isEmpty()) {
                shareIntent.putExtra(Intent.EXTRA_TEXT, caption);
            }
            shareIntent.setClipData(ClipData.newRawUri("Hassana Card", uri));
            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(shareIntent, "مشاركة بطاقة حسنة");
            Activity act = getActivity();
            if (act != null) {
                act.startActivity(chooser);
            } else {
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(chooser);
            }

            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Throwable err) {
            call.reject("SHARE_FAILED", err.getMessage());
        }
    }

    @PluginMethod
    public void saveBackupFile(PluginCall call) {
        try {
            String json = optStr(call, "content", "");
            if (json.isEmpty()) {
                call.reject("INVALID_BACKUP");
                return;
            }
            byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
            String fileName = safeJsonName(optStr(call, "filename", "hassana-backup.json"));
            Context ctx = getContext();

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = ctx.getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                values.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + File.separator + "Hassana");
                values.put(MediaStore.Downloads.IS_PENDING, 1);

                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    call.reject("MEDIA_INSERT_FAILED");
                    return;
                }
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) {
                        call.reject("MEDIA_STREAM_FAILED");
                        return;
                    }
                    out.write(bytes);
                    out.flush();
                }
                values.clear();
                values.put(MediaStore.Downloads.IS_PENDING, 0);
                resolver.update(uri, values, null, null);
                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("savedTo", uri.toString());
                call.resolve(ret);
                return;
            }

            File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Hassana");
            if (!dir.exists() && !dir.mkdirs()) {
                dir = ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            }
            if (dir == null) {
                call.reject("DIR_UNAVAILABLE");
                return;
            }
            File outFile = new File(dir, fileName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(bytes);
                fos.flush();
            }
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("savedTo", outFile.getAbsolutePath());
            call.resolve(ret);
        } catch (Throwable err) {
            call.reject("SAVE_FAILED", err.getMessage());
        }
    }

    @PluginMethod
    public void shareBackupFile(PluginCall call) {
        try {
            String json = optStr(call, "content", "");
            if (json.isEmpty()) {
                call.reject("INVALID_BACKUP");
                return;
            }
            byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
            String fileName = safeJsonName(optStr(call, "filename", "hassana-backup.json"));
            Context ctx = getContext();

            File outFile = new File(ctx.getCacheDir(), fileName);
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(bytes);
                fos.flush();
            }

            Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", outFile);
            Intent shareIntent = new Intent(Intent.ACTION_SEND);
            shareIntent.setType("application/json");
            shareIntent.putExtra(Intent.EXTRA_STREAM, uri);
            shareIntent.setClipData(ClipData.newRawUri("Hassana Backup", uri));
            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(shareIntent, "تصدير نسخة حسنة الاحتياطية");
            Activity act = getActivity();
            if (act != null) {
                act.startActivity(chooser);
            } else {
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(chooser);
            }

            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Throwable err) {
            call.reject("SHARE_FAILED", err.getMessage());
        }
    }
}
`,
    'HassanaPrayerCalc.java': `package com.hassana.app;

import android.os.Build;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;

public final class HassanaPrayerCalc {
    private static final double RAD = Math.PI / 180.0;
    private static final double DEG = 180.0 / Math.PI;

    public static final class Method {
        public final double fajrAngle;
        public final double ishaAngle;
        public final int ishaMinutes;
        public final int dhuhrOffset;

        public Method(double fajrAngle, double ishaAngle, int ishaMinutes, int dhuhrOffset) {
            this.fajrAngle = fajrAngle;
            this.ishaAngle = ishaAngle;
            this.ishaMinutes = ishaMinutes;
            this.dhuhrOffset = dhuhrOffset;
        }
    }

    public static final class DayTimes {
        public final long fajr;
        public final long sunrise;
        public final long dhuhr;
        public final long asr;
        public final long maghrib;
        public final long isha;

        public DayTimes(long fajr, long sunrise, long dhuhr, long asr, long maghrib, long isha) {
            this.fajr = fajr;
            this.sunrise = sunrise;
            this.dhuhr = dhuhr;
            this.asr = asr;
            this.maghrib = maghrib;
            this.isha = isha;
        }
    }

    public static final class NextPrayer {
        public final String key;
        public final String nameAr;
        public final long atMillis;
        public final boolean isTomorrow;

        public NextPrayer(String key, String nameAr, long atMillis, boolean isTomorrow) {
            this.key = key;
            this.nameAr = nameAr;
            this.atMillis = atMillis;
            this.isTomorrow = isTomorrow;
        }
    }

    private static final Map<String, Method> METHODS = new HashMap<>();
    static {
        METHODS.put("dz", new Method(18.0, 17.0, 0, 1));
        METHODS.put("ma", new Method(19.0, 17.0, 0, 1));
        METHODS.put("tn", new Method(18.0, 18.0, 0, 1));
        METHODS.put("eg", new Method(19.5, 17.5, 0, 1));
        METHODS.put("uq", new Method(18.5, 0.0, 90, 0));
        METHODS.put("mwl", new Method(18.0, 17.0, 0, 1));
        METHODS.put("kar", new Method(18.0, 18.0, 0, 1));
        METHODS.put("na", new Method(15.0, 15.0, 0, 1));
    }

    private HassanaPrayerCalc() {}

    public static String autoMethodKey() {
        String tz = TimeZone.getDefault().getID();
        if ("Africa/Algiers".equals(tz)) return "dz";
        if ("Africa/Casablanca".equals(tz)) return "ma";
        if ("Africa/Tunis".equals(tz)) return "tn";
        if ("Africa/Cairo".equals(tz)) return "eg";
        if ("Asia/Riyadh".equals(tz)) return "uq";
        if ("Asia/Karachi".equals(tz)) return "kar";
        if (tz != null && tz.matches("^America/(New_York|Detroit|Chicago|Denver|Phoenix|Los_Angeles|Anchorage|Toronto|Vancouver|Edmonton|Winnipeg|Halifax)$")) {
            return "na";
        }
        return "mwl";
    }

    public static Method resolveMethod(String key) {
        if (key == null || !METHODS.containsKey(key)) {
            return METHODS.get(autoMethodKey());
        }
        return METHODS.get(key);
    }

    private static double[] sunPos(double ms) {
        double T = (ms / 86400000.0 + 2440587.5 - 2451545.0) / 36525.0;
        double L0 = 280.46646 + T * (36000.76983 + T * 3.032e-4);
        double M = (357.52911 + T * (35999.05029 - 1.537e-4 * T)) * RAD;
        double e = 0.016708634 - T * (4.2037e-5 + 1.267e-7 * T);
        double C = Math.sin(M) * (1.914602 - T * (0.004817 + 1.4e-5 * T))
                + Math.sin(2 * M) * (0.019993 - 1.01e-4 * T)
                + Math.sin(3 * M) * 2.89e-4;
        double om = (125.04 - 1934.136 * T) * RAD;
        double lam = (L0 + C - 0.00569 - 0.00478 * Math.sin(om)) * RAD;
        double ep = (23.0 + (26.0 + (21.448 - T * (46.815 + T * (5.9e-4 - T * 1.813e-3))) / 60.0) / 60.0
                + 0.00256 * Math.cos(om)) * RAD;
        double y = Math.pow(Math.tan(ep / 2.0), 2);
        double L = L0 * RAD;
        double d = Math.asin(Math.sin(ep) * Math.sin(lam));
        double q = 4.0 * DEG * (y * Math.sin(2 * L) - 2 * e * Math.sin(M)
                + 4 * e * y * Math.sin(M) * Math.cos(2 * L)
                - 0.5 * y * y * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * M));
        return new double[]{d, q};
    }

    private static double noonTime(double base, double lng, double t) {
        return base + (720.0 - 4.0 * lng - sunPos(t)[1]) * 60000.0;
    }

    private static double evalEvent(double base, double lng, double phi, double dh, double altDeg, boolean isAsr, int dir) {
        double t = dh;
        for (int k = 0; k < 4; k++) {
            double[] p = sunPos(t);
            double alt = isAsr ? Math.atan(1.0 / (1.0 + Math.tan(Math.abs(phi - p[0])))) * DEG : altDeg;
            double a = alt * RAD;
            double c = (Math.sin(a) - Math.sin(phi) * Math.sin(p[0])) / (Math.cos(phi) * Math.cos(p[0]));
            if (c < -1.0 || c > 1.0) return Double.NaN;
            t = noonTime(base, lng, t) + dir * Math.acos(c) * DEG / 15.0 * 3600000.0;
        }
        return t;
    }

    private static boolean isRamadan(Calendar cal) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            try {
                android.icu.util.IslamicCalendar ic = new android.icu.util.IslamicCalendar();
                ic.setTimeInMillis(cal.getTimeInMillis());
                return ic.get(android.icu.util.IslamicCalendar.MONTH) == android.icu.util.IslamicCalendar.RAMADAN;
            } catch (Throwable ignored) {
                return false;
            }
        }
        return false;
    }

    public static DayTimes calcDay(double lat, double lng, Calendar cal, String methodKey) {
        String resolvedKey = METHODS.containsKey(methodKey) ? methodKey : autoMethodKey();
        Method m = resolveMethod(resolvedKey);
        Calendar utcCal = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        utcCal.clear();
        utcCal.set(cal.get(Calendar.YEAR), cal.get(Calendar.MONTH), cal.get(Calendar.DAY_OF_MONTH), 0, 0, 0);
        double base = (double) utcCal.getTimeInMillis();
        double phi = lat * RAD;
        double dh = base + (720.0 - 4.0 * lng) * 60000.0;
        dh = noonTime(base, lng, dh);
        dh = noonTime(base, lng, dh);

        double sr = evalEvent(base, lng, phi, dh, -0.833, false, -1);
        double mg = evalEvent(base, lng, phi, dh, -0.833, false, 1);
        double asr = evalEvent(base, lng, phi, dh, 0.0, true, 1);
        if (Double.isNaN(sr) || Double.isNaN(mg) || Double.isNaN(asr)) return null;

        double fj = evalEvent(base, lng, phi, dh, -m.fajrAngle, false, -1);
        boolean ram = "uq".equals(resolvedKey) && isRamadan(cal);
        double is = m.ishaMinutes > 0
                ? mg + (ram ? 120.0 : (double) m.ishaMinutes) * 60000.0
                : evalEvent(base, lng, phi, dh, -m.ishaAngle, false, 1);

        double night = sr + 86400000.0 - mg;
        if (Double.isNaN(fj)) fj = sr - night / 7.0;
        if (Double.isNaN(is)) is = mg + night / 7.0;

        return new DayTimes(
                Math.round(fj / 60000.0) * 60000L,
                Math.round(sr / 60000.0) * 60000L,
                Math.round((dh + m.dhuhrOffset * 60000.0) / 60000.0) * 60000L,
                Math.round(asr / 60000.0) * 60000L,
                Math.round(mg / 60000.0) * 60000L,
                Math.round(is / 60000.0) * 60000L
        );
    }

    public static NextPrayer getNextPrayer(double lat, double lng, String methodKey, long nowMillis) {
        Calendar todayCal = Calendar.getInstance();
        todayCal.setTimeInMillis(nowMillis);
        DayTimes today = calcDay(lat, lng, todayCal, methodKey);
        if (today == null) return null;

        String[] keys = {"fajr", "dhuhr", "asr", "maghrib", "isha"};
        String[] names = {"الفجر", "الظهر", "العصر", "المغرب", "العشاء"};
        long[] times = {today.fajr, today.dhuhr, today.asr, today.maghrib, today.isha};

        for (int i = 0; i < keys.length; i++) {
            if (times[i] > nowMillis) {
                return new NextPrayer(keys[i], names[i], times[i], false);
            }
        }

        Calendar tomorrowCal = (Calendar) todayCal.clone();
        tomorrowCal.add(Calendar.DAY_OF_MONTH, 1);
        DayTimes tomorrow = calcDay(lat, lng, tomorrowCal, methodKey);
        if (tomorrow == null) return null;
        return new NextPrayer("fajr", "الفجر", tomorrow.fajr, true);
    }

    private static final String[] WEEKDAYS_AR = {
        "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"
    };
    private static final String[] MONTHS_AR = {
        "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
        "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
    };

    public static String formatHm(long millis) {
        SimpleDateFormat fmt = new SimpleDateFormat("HH:mm", Locale.US);
        return fmt.format(new Date(millis));
    }

    public static String formatDateAr(long millis) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(millis);
        int dow = Math.max(0, Math.min(6, c.get(Calendar.DAY_OF_WEEK) - 1));
        int dom = c.get(Calendar.DAY_OF_MONTH);
        int mo = Math.max(0, Math.min(11, c.get(Calendar.MONTH)));
        return String.format(Locale.US, "%s %d %s", WEEKDAYS_AR[dow], dom, MONTHS_AR[mo]);
    }

    public static String formatRemainingShort(long millis) {
        long clamped = Math.max(0L, millis);
        if (clamped < 60000L) {
            return "00:00";
        }
        long totalMin = (clamped + 59999L) / 60000L;
        long h = totalMin / 60L;
        long m = totalMin % 60L;
        return String.format(Locale.US, "%02d:%02d", h, m);
    }
}
`,
    'HassanaCalendarCalc.java': `package com.hassana.app;

import android.os.Build;
import java.util.Calendar;
import java.util.Locale;

public final class HassanaCalendarCalc {
    public static final int DOT_NONE = 0;
    public static final int DOT_FAST = 1;
    public static final int DOT_GOLD = 2;
    public static final int DOT_EVENT = 3;

    private static final String[] HIJRI_MONTHS = {
        "محرم", "صفر", "ربيع الأول", "ربيع الآخر",
        "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان",
        "رمضان", "شوال", "ذو القعدة", "ذو الحجة"
    };
    private static final String[] WEEKDAYS = {
        "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"
    };
    private static final String[] GREG_MONTHS = {
        "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
        "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
    };

    public static final class HijriDate {
        public final int year;
        public final int month; // 1..12
        public final int day;   // 1..30

        public HijriDate(int year, int month, int day) {
            this.year = year;
            this.month = month;
            this.day = day;
        }
    }

    public static final class Cell {
        public boolean valid;
        public int hijriDay;
        public int gregDay;
        public boolean isToday;
        public boolean isFriday;
        public boolean isVirtuous;
        public int dotKind;
    }

    public static final class MonthModel {
        public String hijriHeader;
        public String hijriYear;
        public String weekdayName;
        public String gregorianText;
        public Cell[] cells = new Cell[42];
        public String nextEventName;
        public String nextEventRem;
        public int nextEventDot;
    }

    private HassanaCalendarCalc() {}

    public static HijriDate resolveHijri(Calendar greg, int hjo) {
        Calendar shifted = (Calendar) greg.clone();
        shifted.add(Calendar.DAY_OF_MONTH, Math.max(-2, Math.min(2, hjo)));
        shifted.set(Calendar.HOUR_OF_DAY, 12);
        shifted.set(Calendar.MINUTE, 0);
        shifted.set(Calendar.SECOND, 0);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            try {
                android.icu.util.ULocale ul = android.icu.util.ULocale.forLanguageTag("en-u-ca-islamic-umalqura");
                android.icu.util.Calendar ic = android.icu.util.Calendar.getInstance(ul);
                ic.setTimeInMillis(shifted.getTimeInMillis());
                int y = ic.get(android.icu.util.Calendar.YEAR);
                int m = ic.get(android.icu.util.Calendar.MONTH) + 1;
                int d = ic.get(android.icu.util.Calendar.DAY_OF_MONTH);
                if (m >= 1 && m <= 12 && d >= 1 && d <= 30) {
                    return new HijriDate(y, m, d);
                }
            } catch (Throwable ignored) {}
        }

        int gy = shifted.get(Calendar.YEAR);
        int gm = shifted.get(Calendar.MONTH) + 1;
        int gd = shifted.get(Calendar.DAY_OF_MONTH);
        int a = (14 - gm) / 12;
        int y = gy + 4800 - a;
        int m = gm + 12 * a - 3;
        long jd = gd + (153L * m + 2) / 5 + 365L * y + y / 4 - y / 100 + y / 400 - 32045;
        long l = jd - 1948440 + 10632;
        long n = (l - 1) / 10631;
        l = l - 10631 * n + 354;
        long j = ((10985 - l) / 5316) * ((50 * l) / 17719) + (l / 5670) * ((43 * l) / 15238);
        l = l - ((30 - j) / 15) * ((17719 * j) / 50) - (j / 16) * ((15238 * j) / 43) + 29;
        int hm = (int) ((24 * l) / 709);
        int hd = (int) (l - (709 * hm) / 24);
        int hy = (int) (30 * n + j - 30);
        return new HijriDate(hy, Math.max(1, Math.min(12, hm)), Math.max(1, Math.min(30, hd)));
    }

    private static boolean isWhiteDay(int m, int d) {
        return m != 9 && d >= 13 && d <= 15 && !(m == 12 && d == 13);
    }

    private static boolean isVirtuousDay(int m, int d) {
        if (m == 1 && (d == 9 || d == 10)) return true; // Tasu'a & Ashura
        if (m == 9 && (d == 1 || (d >= 21 && d <= 30 && d % 2 == 1))) return true; // Ramadan 1 & odd nights
        if (m == 10 && d == 1) return true; // Eid al-Fitr
        if (m == 12 && (d >= 1 && d <= 10)) return true; // First 10 Dhul-Hijjah, Arafah, Eid al-Adha
        return false;
    }

    private static int classifyDot(int m, int d) {
        if (isWhiteDay(m, d)) return DOT_FAST;
        if (m == 1 && (d == 9 || d == 10)) return DOT_FAST;
        if (m == 12 && d == 9) return DOT_FAST;
        if ((m == 9 && d >= 21 && d <= 30 && d % 2 == 1) || (m == 12 && d >= 1 && d <= 13 && d != 9)) return DOT_GOLD;
        if ((m == 10 && d == 1) || (m == 12 && d == 10) || (m == 9 && d == 1)) return DOT_GOLD;
        if ((m == 1 && d == 1) || (m == 3 && d == 12) || (m == 7 && d == 27) || (m == 9 && (d == 17 || d == 20))) return DOT_EVENT;
        return DOT_NONE;
    }

    private static String exactStartEventName(int m, int d) {
        if (m == 1 && d == 1) return "رأس السنة الهجرية";
        if (m == 1 && d == 9) return "صيام تاسوعاء";
        if (m == 1 && d == 10) return "صيام يوم عاشوراء";
        if (m == 3 && d == 12) return "ذكرى المولد النبوي";
        if (m == 7 && d == 27) return "ذكرى الإسراء والمعراج";
        if (m == 9 && d == 1) return "بداية شهر رمضان";
        if (m == 9 && d == 17) return "ذكرى غزوة بدر";
        if (m == 9 && d == 20) return "ذكرى فتح مكة";
        if (m == 9 && d == 21) return "العشر الأواخر من رمضان";
        if (m == 10 && d == 1) return "عيد الفطر";
        if (m == 12 && d == 1) return "العشر الأوائل من ذي الحجة";
        if (m == 12 && d == 8) return "يوم التروية";
        if (m == 12 && d == 9) return "صيام يوم عرفة";
        if (m == 12 && d == 10) return "عيد الأضحى";
        if (m == 12 && d == 11) return "أيام التشريق";
        if (isWhiteDay(m, d) && d == 13) return "صيام الأيام البيض";
        return null;
    }

    private static int exactStartEventDot(int m, int d) {
        if (isWhiteDay(m, d) && d == 13) return DOT_FAST;
        if ((m == 1 && (d == 9 || d == 10)) || (m == 12 && d == 9)) return DOT_FAST;
        if ((m == 1 && d == 1) || (m == 3 && d == 12) || (m == 7 && d == 27) || (m == 9 && (d == 17 || d == 20)) || (m == 12 && d == 8)) {
            return DOT_EVENT;
        }
        return DOT_GOLD;
    }

    public static String formatRem(int days) {
        if (days <= 0) return "اليوم";
        if (days == 1) return "غدًا";
        if (days == 2) return "بعد يومين";
        if (days <= 10) return String.format(Locale.US, "بعد %d أيام", days);
        return String.format(Locale.US, "بعد %d يومًا", days);
    }

    public static MonthModel build(long nowMillis, int hjo) {
        MonthModel model = new MonthModel();
        for (int i = 0; i < 42; i++) model.cells[i] = new Cell();

        Calendar today = Calendar.getInstance();
        today.setTimeInMillis(nowMillis);
        today.set(Calendar.HOUR_OF_DAY, 12);
        today.set(Calendar.MINUTE, 0);
        today.set(Calendar.SECOND, 0);

        HijriDate cur = resolveHijri(today, hjo);
        String monthName = HIJRI_MONTHS[Math.max(0, Math.min(11, cur.month - 1))];
        int dowToday = today.get(Calendar.DAY_OF_WEEK) - 1;
        String gregMonth = GREG_MONTHS[today.get(Calendar.MONTH)];

        model.hijriHeader = String.format(Locale.US, "%d %s", cur.day, monthName);
        model.hijriYear = String.format(Locale.US, "%d هـ", cur.year);
        model.weekdayName = WEEKDAYS[Math.max(0, Math.min(6, dowToday))];
        model.gregorianText = String.format(Locale.US, "%d %s %d",
                today.get(Calendar.DAY_OF_MONTH), gregMonth, today.get(Calendar.YEAR));

        // Find Hijri month start in Gregorian calendar
        Calendar start = (Calendar) today.clone();
        start.add(Calendar.DAY_OF_MONTH, -(cur.day - 1));
        for (int k = 0; k < 10; k++) {
            HijriDate probe = resolveHijri(start, hjo);
            int keyProbe = probe.year * 12 + probe.month;
            int keyTarget = cur.year * 12 + cur.month;
            if (keyProbe == keyTarget && probe.day == 1) break;
            if (keyProbe == keyTarget) start.add(Calendar.DAY_OF_MONTH, 1 - probe.day);
            else if (keyProbe < keyTarget) start.add(Calendar.DAY_OF_MONTH, 1);
            else start.add(Calendar.DAY_OF_MONTH, -1);
        }

        int daysInMonth = 29;
        Calendar probeLen = (Calendar) start.clone();
        probeLen.add(Calendar.DAY_OF_MONTH, 29);
        HijriDate d30 = resolveHijri(probeLen, hjo);
        if (d30.year == cur.year && d30.month == cur.month) {
            daysInMonth = 30;
        }

        int firstDow = start.get(Calendar.DAY_OF_WEEK) - 1; // 0=Sun..6=Sat
        Calendar cursor = (Calendar) start.clone();
        for (int i = 0; i < daysInMonth; i++) {
            int idx = firstDow + i;
            if (idx >= 0 && idx < 42) {
                Cell cell = model.cells[idx];
                int hd = i + 1;
                cell.valid = true;
                cell.hijriDay = hd;
                cell.gregDay = cursor.get(Calendar.DAY_OF_MONTH);
                cell.isToday = (hd == cur.day);
                cell.isFriday = (cursor.get(Calendar.DAY_OF_WEEK) == Calendar.FRIDAY);
                cell.isVirtuous = isVirtuousDay(cur.month, hd);
                cell.dotKind = classifyDot(cur.month, hd);
            }
            cursor.add(Calendar.DAY_OF_MONTH, 1);
        }

        // Next upcoming virtuous day / occasion
        model.nextEventName = "صيام الأيام البيض";
        model.nextEventRem = "";
        model.nextEventDot = DOT_FAST;
        Calendar scan = (Calendar) today.clone();
        for (int i = 0; i <= 180; i++) {
            HijriDate h = resolveHijri(scan, hjo);
            String name = exactStartEventName(h.month, h.day);
            if (name == null && i == 0 && isWhiteDay(h.month, h.day)) {
                name = "صيام الأيام البيض";
            }
            if (name != null) {
                model.nextEventName = name;
                model.nextEventRem = formatRem(i);
                model.nextEventDot = exactStartEventDot(h.month, h.day);
                break;
            }
            scan.add(Calendar.DAY_OF_MONTH, 1);
        }

        return model;
    }
}
`,
    'CalendarWidgetProvider.java': `package com.hassana.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.text.Layout;
import android.view.View;
import android.widget.RemoteViews;

public class CalendarWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_REFRESH_CALENDAR = "com.hassana.app.ACTION_REFRESH_CALENDAR";

    private static final int[] CELL_IDS = {
        R.id.cal_cell_0, R.id.cal_cell_1, R.id.cal_cell_2, R.id.cal_cell_3, R.id.cal_cell_4, R.id.cal_cell_5, R.id.cal_cell_6,
        R.id.cal_cell_7, R.id.cal_cell_8, R.id.cal_cell_9, R.id.cal_cell_10, R.id.cal_cell_11, R.id.cal_cell_12, R.id.cal_cell_13,
        R.id.cal_cell_14, R.id.cal_cell_15, R.id.cal_cell_16, R.id.cal_cell_17, R.id.cal_cell_18, R.id.cal_cell_19, R.id.cal_cell_20,
        R.id.cal_cell_21, R.id.cal_cell_22, R.id.cal_cell_23, R.id.cal_cell_24, R.id.cal_cell_25, R.id.cal_cell_26, R.id.cal_cell_27,
        R.id.cal_cell_28, R.id.cal_cell_29, R.id.cal_cell_30, R.id.cal_cell_31, R.id.cal_cell_32, R.id.cal_cell_33, R.id.cal_cell_34,
        R.id.cal_cell_35, R.id.cal_cell_36, R.id.cal_cell_37, R.id.cal_cell_38, R.id.cal_cell_39, R.id.cal_cell_40, R.id.cal_cell_41
    };

    private static final int[] OUTLINE_IDS = {
        R.id.cal_outline_0, R.id.cal_outline_1, R.id.cal_outline_2, R.id.cal_outline_3, R.id.cal_outline_4, R.id.cal_outline_5, R.id.cal_outline_6,
        R.id.cal_outline_7, R.id.cal_outline_8, R.id.cal_outline_9, R.id.cal_outline_10, R.id.cal_outline_11, R.id.cal_outline_12, R.id.cal_outline_13,
        R.id.cal_outline_14, R.id.cal_outline_15, R.id.cal_outline_16, R.id.cal_outline_17, R.id.cal_outline_18, R.id.cal_outline_19, R.id.cal_outline_20,
        R.id.cal_outline_21, R.id.cal_outline_22, R.id.cal_outline_23, R.id.cal_outline_24, R.id.cal_outline_25, R.id.cal_outline_26, R.id.cal_outline_27,
        R.id.cal_outline_28, R.id.cal_outline_29, R.id.cal_outline_30, R.id.cal_outline_31, R.id.cal_outline_32, R.id.cal_outline_33, R.id.cal_outline_34,
        R.id.cal_outline_35, R.id.cal_outline_36, R.id.cal_outline_37, R.id.cal_outline_38, R.id.cal_outline_39, R.id.cal_outline_40, R.id.cal_outline_41
    };

    private static final int[] HIJRI_IDS = {
        R.id.cal_hd_0, R.id.cal_hd_1, R.id.cal_hd_2, R.id.cal_hd_3, R.id.cal_hd_4, R.id.cal_hd_5, R.id.cal_hd_6,
        R.id.cal_hd_7, R.id.cal_hd_8, R.id.cal_hd_9, R.id.cal_hd_10, R.id.cal_hd_11, R.id.cal_hd_12, R.id.cal_hd_13,
        R.id.cal_hd_14, R.id.cal_hd_15, R.id.cal_hd_16, R.id.cal_hd_17, R.id.cal_hd_18, R.id.cal_hd_19, R.id.cal_hd_20,
        R.id.cal_hd_21, R.id.cal_hd_22, R.id.cal_hd_23, R.id.cal_hd_24, R.id.cal_hd_25, R.id.cal_hd_26, R.id.cal_hd_27,
        R.id.cal_hd_28, R.id.cal_hd_29, R.id.cal_hd_30, R.id.cal_hd_31, R.id.cal_hd_32, R.id.cal_hd_33, R.id.cal_hd_34,
        R.id.cal_hd_35, R.id.cal_hd_36, R.id.cal_hd_37, R.id.cal_hd_38, R.id.cal_hd_39, R.id.cal_hd_40, R.id.cal_hd_41
    };

    private static final int[] GREG_IDS = {
        R.id.cal_gd_0, R.id.cal_gd_1, R.id.cal_gd_2, R.id.cal_gd_3, R.id.cal_gd_4, R.id.cal_gd_5, R.id.cal_gd_6,
        R.id.cal_gd_7, R.id.cal_gd_8, R.id.cal_gd_9, R.id.cal_gd_10, R.id.cal_gd_11, R.id.cal_gd_12, R.id.cal_gd_13,
        R.id.cal_gd_14, R.id.cal_gd_15, R.id.cal_gd_16, R.id.cal_gd_17, R.id.cal_gd_18, R.id.cal_gd_19, R.id.cal_gd_20,
        R.id.cal_gd_21, R.id.cal_gd_22, R.id.cal_gd_23, R.id.cal_gd_24, R.id.cal_gd_25, R.id.cal_gd_26, R.id.cal_gd_27,
        R.id.cal_gd_28, R.id.cal_gd_29, R.id.cal_gd_30, R.id.cal_gd_31, R.id.cal_gd_32, R.id.cal_gd_33, R.id.cal_gd_34,
        R.id.cal_gd_35, R.id.cal_gd_36, R.id.cal_gd_37, R.id.cal_gd_38, R.id.cal_gd_39, R.id.cal_gd_40, R.id.cal_gd_41
    };

    private static final int[] DOT_IDS = {
        R.id.cal_dot_0, R.id.cal_dot_1, R.id.cal_dot_2, R.id.cal_dot_3, R.id.cal_dot_4, R.id.cal_dot_5, R.id.cal_dot_6,
        R.id.cal_dot_7, R.id.cal_dot_8, R.id.cal_dot_9, R.id.cal_dot_10, R.id.cal_dot_11, R.id.cal_dot_12, R.id.cal_dot_13,
        R.id.cal_dot_14, R.id.cal_dot_15, R.id.cal_dot_16, R.id.cal_dot_17, R.id.cal_dot_18, R.id.cal_dot_19, R.id.cal_dot_20,
        R.id.cal_dot_21, R.id.cal_dot_22, R.id.cal_dot_23, R.id.cal_dot_24, R.id.cal_dot_25, R.id.cal_dot_26, R.id.cal_dot_27,
        R.id.cal_dot_28, R.id.cal_dot_29, R.id.cal_dot_30, R.id.cal_dot_31, R.id.cal_dot_32, R.id.cal_dot_33, R.id.cal_dot_34,
        R.id.cal_dot_35, R.id.cal_dot_36, R.id.cal_dot_37, R.id.cal_dot_38, R.id.cal_dot_39, R.id.cal_dot_40, R.id.cal_dot_41
    };

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager appWidgetManager, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        updateWidgets(context, appWidgetManager, new int[]{appWidgetId});
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null) return;
        String action = intent.getAction();
        if (ACTION_REFRESH_CALENDAR.equals(action)
                || Intent.ACTION_DATE_CHANGED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            if (mgr != null) {
                int[] ids = mgr.getAppWidgetIds(new ComponentName(context, CalendarWidgetProvider.class));
                if (ids != null && ids.length > 0) {
                    updateWidgets(context, mgr, ids);
                }
            }
        }
    }

    private static Bitmap renderCalendarGridBitmap(
            Context context,
            HassanaCalendarCalc.MonthModel model,
            int gridWidthDp,
            int gridHeightDp,
            int textPrimary,
            int textMuted,
            int textAccent,
            int dotFastColor,
            int dotGoldColor,
            int dotEventColor
    ) {
        if (model == null || model.cells == null) return null;
        try {
            int numRows = 5;
            for (int i = 35; i < 42; i++) {
                if (model.cells[i] != null && model.cells[i].valid) {
                    numRows = 6;
                    break;
                }
            }

            float wDp = Math.max(170f, (float) gridWidthDp);
            float hDp = Math.max(numRows == 6 ? 128f : 112f, (float) gridHeightDp);

            float density = context.getResources().getDisplayMetrics().density;
            float baseScale = Math.max(1.5f, Math.min(density > 0f ? density : 2.0f, 2.25f));
            // Stay comfortably inside Android RemoteViews Binder IPC budget (< 480 KB ARGB_8888)
            float area = wDp * hDp;
            float maxScale = (float) Math.sqrt(112000.0 / Math.max(1.0, area));
            float scale = Math.max(1.15f, Math.min(baseScale, maxScale));

            int bmpW = Math.max(32, Math.round(wDp * scale));
            int bmpH = Math.max(32, Math.round(hDp * scale));
            Bitmap bmp = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888);
            bmp.setDensity(Math.round(android.util.DisplayMetrics.DENSITY_DEFAULT * scale));
            android.graphics.Canvas canvas = new android.graphics.Canvas(bmp);

            float wkH = Math.max(11f, Math.min(18f, hDp * 0.105f));
            float wkGap = Math.max(2f, Math.min(5f, hDp * 0.025f));
            float rowsTop = wkH + wkGap;
            float rowH = Math.max(16f, (hDp - rowsTop) / numRows);
            float colW = wDp / 7f;

            android.graphics.Paint wkPaint = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG | android.graphics.Paint.SUBPIXEL_TEXT_FLAG);
            wkPaint.setTypeface(HassanaWidgetTextRenderer.getTypeface(context, HassanaWidgetTextRenderer.FONT_IBM_MEDIUM));
            wkPaint.setColor(textMuted);
            wkPaint.setTextAlign(android.graphics.Paint.Align.CENTER);
            wkPaint.setTextSize(Math.max(8f, Math.min(11f, wkH * 0.65f)) * scale);

            String[] wkLabels = {"ح", "ن", "ث", "ر", "خ", "ج", "س"};
            android.graphics.Paint.FontMetrics wkFm = wkPaint.getFontMetrics();
            float wkBaseline = (wkH * 0.5f) * scale - (wkFm.ascent + wkFm.descent) * 0.5f;
            for (int c = 0; c < 7; c++) {
                float cx = (wDp - (c + 0.5f) * colW) * scale;
                canvas.drawText(wkLabels[c], cx, wkBaseline, wkPaint);
            }

            android.graphics.Paint hijriPaint = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG | android.graphics.Paint.SUBPIXEL_TEXT_FLAG);
            hijriPaint.setTypeface(HassanaWidgetTextRenderer.getTypeface(context, HassanaWidgetTextRenderer.FONT_ALEXANDRIA_MEDIUM));
            hijriPaint.setTextAlign(android.graphics.Paint.Align.CENTER);

            android.graphics.Paint gregPaint = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG | android.graphics.Paint.SUBPIXEL_TEXT_FLAG);
            gregPaint.setTypeface(HassanaWidgetTextRenderer.getTypeface(context, HassanaWidgetTextRenderer.FONT_IBM_REGULAR));
            gregPaint.setColor(textMuted);
            gregPaint.setTextAlign(android.graphics.Paint.Align.CENTER);

            android.graphics.Paint outlinePaint = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            outlinePaint.setStyle(android.graphics.Paint.Style.STROKE);
            outlinePaint.setColor(textAccent);

            android.graphics.Paint dotPaint = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
            dotPaint.setStyle(android.graphics.Paint.Style.FILL);

            float availH = Math.max(14f, rowH - 3.6f);
            float fitK = Math.max(0.55f, Math.min(1.08f, (availH - 1.5f) / 25.0f));
            float hijriDp = Math.max(7.8f, Math.min(13.2f, 12.2f * fitK));
            float gregDp = Math.max(5.8f, Math.min(9.5f, 8.6f * fitK));
            float dotR = Math.max(1.45f, Math.min(2.25f, 2.0f * fitK));
            float gap1 = Math.max(1.2f, Math.min(2.6f, 2.2f * fitK));
            float gap2 = Math.max(1.2f, Math.min(2.6f, 2.1f * fitK));

            hijriPaint.setTextSize(hijriDp * scale);
            gregPaint.setTextSize(gregDp * scale);
            float hCap = hijriDp * 0.72f;
            float gCap = gregDp * 0.72f;
            float stackH = hCap + gap1 + gCap + gap2 + dotR * 2f;

            for (int r = 0; r < numRows; r++) {
                float rTop = rowsTop + r * rowH;
                float rCenterY = rTop + rowH * 0.5f;
                float stackTop = rCenterY - stackH * 0.5f;
                float hijriBaseY = (stackTop + hCap) * scale;
                float gregBaseY = (stackTop + hCap + gap1 + gCap) * scale;
                float dotCy = (stackTop + hCap + gap1 + gCap + gap2 + dotR) * scale;

                for (int c = 0; c < 7; c++) {
                    int idx = r * 7 + c;
                    HassanaCalendarCalc.Cell cell = model.cells[idx];
                    if (cell == null || !cell.valid) continue;

                    float cxDp = wDp - (c + 0.5f) * colW;
                    float cx = cxDp * scale;

                    if (cell.isToday) {
                        float boxH = Math.max(14f, rowH - 2.4f);
                        float boxW = Math.min(colW - 3.2f, Math.max(boxH * 1.06f, 24f));
                        float left = (cxDp - boxW * 0.5f) * scale;
                        float top = (rCenterY - boxH * 0.5f) * scale;
                        float rad = Math.min(boxW, boxH) * 0.28f * scale;
                        outlinePaint.setStrokeWidth(Math.max(1.0f, 1.35f * scale));
                        android.graphics.RectF rect = new android.graphics.RectF(left, top, left + boxW * scale, top + boxH * scale);
                        canvas.drawRoundRect(rect, rad, rad, outlinePaint);
                    } else if (cell.isVirtuous) {
                        float ringR = Math.min((colW - 4.0f) * 0.5f, (rowH - 3.0f) * 0.5f) * scale;
                        outlinePaint.setStrokeWidth(Math.max(0.95f, 1.15f * scale));
                        canvas.drawCircle(cx, rCenterY * scale, ringR, outlinePaint);
                    }

                    hijriPaint.setColor(cell.isToday ? textPrimary : (cell.isVirtuous ? textAccent : textPrimary));
                    canvas.drawText(String.valueOf(cell.hijriDay), cx, hijriBaseY, hijriPaint);
                    canvas.drawText(String.valueOf(cell.gregDay), cx, gregBaseY, gregPaint);

                    if (cell.dotKind != HassanaCalendarCalc.DOT_NONE) {
                        int dColor = cell.dotKind == HassanaCalendarCalc.DOT_FAST
                                ? dotFastColor
                                : (cell.dotKind == HassanaCalendarCalc.DOT_GOLD ? dotGoldColor : dotEventColor);
                        dotPaint.setColor(dColor);
                        canvas.drawCircle(cx, dotCy, dotR * scale, dotPaint);
                    }
                }
            }
            return bmp;
        } catch (Throwable ignored) {
            return null;
        }
    }

    public static void updateWidgets(Context context, AppWidgetManager mgr, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences(HassanaWidgetBridgePlugin.PREFS_NAME, Context.MODE_PRIVATE);
        int hjo = prefs.getInt("hjo", 0);
        HassanaCalendarCalc.MonthModel model = HassanaCalendarCalc.build(System.currentTimeMillis(), hjo);
        PendingIntent openCalPi = HassanaWidgetUpdater.createAppLaunchPendingIntent(context, "cal", 3004);

        boolean dark = HassanaWidgetUpdater.isDarkTheme(context);
        int layoutId = dark ? R.layout.widget_calendar_dark : R.layout.widget_calendar_light;
        int textPrimary = dark ? 0xFFF1F0E6 : 0xFF202B27;
        int textMuted = dark ? 0xFF9DB3A8 : 0xFF5E6F65;
        int textAccent = dark ? 0xFFB89A62 : 0xFF82693A;
        int dotFastColor = dark ? 0xFF2F8F74 : 0xFF1B5143;
        int dotGoldColor = dark ? 0xFFB89A62 : 0xFF82693A;
        int dotEventColor = dark ? 0xFF9DB3A8 : 0xFF5E6F65;

        int todayBg = dark ? R.drawable.widget_cal_today_dark : R.drawable.widget_cal_today_light;
        int ringBg = dark ? R.drawable.widget_cal_ring_dark : R.drawable.widget_cal_ring_light;
        int dotFast = dark ? R.drawable.widget_cal_dot_fast_dark : R.drawable.widget_cal_dot_fast_light;
        int dotGold = dark ? R.drawable.widget_cal_dot_gold_dark : R.drawable.widget_cal_dot_gold_light;
        int dotEvent = dark ? R.drawable.widget_cal_dot_event_dark : R.drawable.widget_cal_dot_event_light;

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);
            views.setOnClickPendingIntent(R.id.widget_cal_root, openCalPi);

            int[] sizeDp = HassanaWidgetTextRenderer.resolveWidgetSizeDp(mgr, context, widgetId, 300, 260);
            int contentW = Math.max(170, Math.min(400, sizeDp[0] - 32));
            int gridH = Math.max(108, Math.min(340, sizeDp[1] - 116));
            int hijriMaxW = Math.max(75, Math.round(contentW * 0.38f));
            int yearMaxW = Math.max(48, Math.round(contentW * 0.22f));
            int rightColMaxW = Math.max(85, Math.round(contentW * 0.42f));

            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_cal_hijri_img, R.id.widget_cal_hijri,
                    model.hijriHeader,
                    HassanaWidgetTextRenderer.FONT_ALEXANDRIA_SEMIBOLD,
                    19f, textPrimary, hijriMaxW, 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
            );
            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_cal_year_img, R.id.widget_cal_year,
                    model.hijriYear,
                    HassanaWidgetTextRenderer.FONT_IBM_MEDIUM,
                    12f, textAccent, yearMaxW, 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
            );
            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_cal_weekday_img, R.id.widget_cal_weekday,
                    model.weekdayName,
                    HassanaWidgetTextRenderer.FONT_ALEXANDRIA_MEDIUM,
                    12f, textPrimary, rightColMaxW, 1, Layout.Alignment.ALIGN_OPPOSITE, 1.0f
            );
            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_cal_greg_img, R.id.widget_cal_greg,
                    model.gregorianText,
                    HassanaWidgetTextRenderer.FONT_IBM_REGULAR,
                    10.5f, textMuted, rightColMaxW, 1, Layout.Alignment.ALIGN_OPPOSITE, 1.0f
            );

            android.graphics.Bitmap gridBmp = renderCalendarGridBitmap(
                    context, model, contentW, gridH,
                    textPrimary, textMuted, textAccent,
                    dotFastColor, dotGoldColor, dotEventColor
            );
            if (gridBmp != null) {
                views.setImageViewBitmap(R.id.widget_cal_grid_img, gridBmp);
                views.setViewVisibility(R.id.widget_cal_grid_img, View.VISIBLE);
                views.setViewVisibility(R.id.widget_cal_weekdays, View.GONE);
                views.setViewVisibility(R.id.widget_cal_rows, View.GONE);
            } else {
                views.setViewVisibility(R.id.widget_cal_grid_img, View.GONE);
                views.setViewVisibility(R.id.widget_cal_weekdays, View.VISIBLE);
                views.setViewVisibility(R.id.widget_cal_rows, View.VISIBLE);
                for (int i = 0; i < 42; i++) {
                    HassanaCalendarCalc.Cell cell = model.cells[i];
                    if (cell == null || !cell.valid) {
                        views.setViewVisibility(CELL_IDS[i], View.INVISIBLE);
                        continue;
                    }
                    views.setViewVisibility(CELL_IDS[i], View.VISIBLE);
                    views.setTextViewText(HIJRI_IDS[i], String.valueOf(cell.hijriDay));
                    views.setTextViewText(GREG_IDS[i], String.valueOf(cell.gregDay));
                    views.setTextColor(HIJRI_IDS[i], cell.isToday ? textPrimary : (cell.isVirtuous ? textAccent : textPrimary));
                    views.setTextColor(GREG_IDS[i], textMuted);

                    if (cell.isToday) {
                        views.setImageViewResource(OUTLINE_IDS[i], todayBg);
                        views.setViewVisibility(OUTLINE_IDS[i], View.VISIBLE);
                    } else if (cell.isVirtuous) {
                        views.setImageViewResource(OUTLINE_IDS[i], ringBg);
                        views.setViewVisibility(OUTLINE_IDS[i], View.VISIBLE);
                    } else {
                        views.setViewVisibility(OUTLINE_IDS[i], View.INVISIBLE);
                    }

                    if (cell.dotKind == HassanaCalendarCalc.DOT_FAST) {
                        views.setImageViewResource(DOT_IDS[i], dotFast);
                        views.setViewVisibility(DOT_IDS[i], View.VISIBLE);
                    } else if (cell.dotKind == HassanaCalendarCalc.DOT_GOLD) {
                        views.setImageViewResource(DOT_IDS[i], dotGold);
                        views.setViewVisibility(DOT_IDS[i], View.VISIBLE);
                    } else if (cell.dotKind == HassanaCalendarCalc.DOT_EVENT) {
                        views.setImageViewResource(DOT_IDS[i], dotEvent);
                        views.setViewVisibility(DOT_IDS[i], View.VISIBLE);
                    } else {
                        views.setViewVisibility(DOT_IDS[i], View.INVISIBLE);
                    }
                }
            }

            int footerDotColor = model.nextEventDot == HassanaCalendarCalc.DOT_FAST
                    ? dotFastColor
                    : (model.nextEventDot == HassanaCalendarCalc.DOT_GOLD ? dotGoldColor : dotEventColor);
            android.graphics.Bitmap footerDotBmp = HassanaWidgetTextRenderer.renderDotBitmap(context, 7f, footerDotColor);
            if (footerDotBmp != null) {
                views.setImageViewBitmap(R.id.widget_cal_event_dot, footerDotBmp);
            } else {
                int footerDotRes = model.nextEventDot == HassanaCalendarCalc.DOT_FAST
                        ? dotFast
                        : (model.nextEventDot == HassanaCalendarCalc.DOT_GOLD ? dotGold : dotEvent);
                views.setImageViewResource(R.id.widget_cal_event_dot, footerDotRes);
            }

            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_cal_event_name_img, R.id.widget_cal_event_name,
                    model.nextEventName,
                    HassanaWidgetTextRenderer.FONT_ALEXANDRIA_MEDIUM,
                    11.5f, textPrimary, Math.max(96, contentW - 110), 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
            );
            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_cal_event_rem_img, R.id.widget_cal_event_rem,
                    model.nextEventRem,
                    HassanaWidgetTextRenderer.FONT_ALEXANDRIA_MEDIUM,
                    11.5f, textAccent, 96, 1, Layout.Alignment.ALIGN_OPPOSITE, 1.0f
            );

            mgr.updateAppWidget(widgetId, views);
        }
    }
}
`,
    'HassanaDuaBank.java': `package com.hassana.app;

import java.util.Random;

public final class HassanaDuaBank {
    public static final class DuaItem {
        public final String text;
        public final String source;

        public DuaItem(String text, String source) {
            this.text = text;
            this.source = source;
        }
    }

    private static final DuaItem[] ITEMS = new DuaItem[]{
        new DuaItem("رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ", "سورة البقرة: 201"),
        new DuaItem("رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً ۚ إِنَّكَ أَنتَ الْوَهَّابُ", "سورة آل عمران: 8"),
        new DuaItem("رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي", "سورة طه: 25–26"),
        new DuaItem("رَبِّ زِدْنِي عِلْمًا", "سورة طه: 114"),
        new DuaItem("لَّا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ", "سورة الأنبياء: 87"),
        new DuaItem("رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ", "سورة إبراهيم: 41"),
        new DuaItem("رَّبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا", "سورة الإسراء: 24"),
        new DuaItem("رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا", "سورة الفرقان: 74"),
        new DuaItem("رَبَّنَا آتِنَا مِن لَّدُنكَ رَحْمَةً وَهَيِّئْ لَنَا مِنْ أَمْرِنَا رَشَدًا", "سورة الكهف: 10"),
        new DuaItem("رَبِّ إِنِّي لِمَا أَنزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ", "سورة القصص: 24"),
        new DuaItem("رَبَّنَا تَقَبَّلْ مِنَّا ۖ إِنَّكَ أَنتَ السَّمِيعُ الْعَلِيمُ", "سورة البقرة: 127"),
        new DuaItem("رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِن ذُرِّيَّتِي ۚ رَبَّنَا وَتَقَبَّلْ دُعَاءِ", "سورة إبراهيم: 40"),
        new DuaItem("حَسْبِيَ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ ۖ عَلَيْهِ تَوَكَّلْتُ ۖ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ", "سورة التوبة: 129"),
        new DuaItem("رَبَّنَا ظَلَمْنَا أَنفُسَنَا وَإِن لَّمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ", "سورة الأعراف: 23"),
        new DuaItem("رَبِّ هَبْ لِي حُكْمًا وَأَلْحِقْنِي بِالصَّالِحِينَ", "سورة الشعراء: 83"),
        new DuaItem("اللهم أنت ربي لا إله إلا أنت، خلقتني وأنا عبدك، وأنا على عهدك ووعدك ما استطعت، أعوذ بك من شر ما صنعت", "صحيح البخاري · سيد الاستغفار"),
        new DuaItem("اللهم إني أسألك الهدى والتقى والعفاف والغنى", "صحيح مسلم"),
        new DuaItem("يا حي يا قيوم، برحمتك أستغيث، أصلح لي شأني كله، ولا تكلني إلى نفسي طرفة عين", "المستدرك على الصحيحين"),
        new DuaItem("يا مقلب القلوب، ثبّت قلبي على دينك", "سنن الترمذي"),
        new DuaItem("اللهم أعني على ذكرك وشكرك وحسن عبادتك", "سنن أبي داود والنسائي"),
        new DuaItem("اللهم لا سهل إلا ما جعلته سهلًا، وأنت تجعل الحزن إذا شئت سهلًا", "صحيح ابن حبان"),
        new DuaItem("اللهم إني أسألك العفو والعافية في الدنيا والآخرة، وفي ديني ودنياي وأهلي ومالي", "سنن أبي داود"),
        new DuaItem("اللهم اهدني وسددني", "صحيح مسلم"),
        new DuaItem("اللهم آتِ نفسي تقواها، وزكِّها أنت خير من زكّاها، أنت وليّها ومولاها", "صحيح مسلم"),
        new DuaItem("اللهم انفعني بما علمتني، وعلمني ما ينفعني، وزدني علمًا", "سنن الترمذي وابن ماجه"),
        new DuaItem("اللهم رحمتك أرجو، فلا تكلني إلى نفسي طرفة عين، وأصلح لي شأني كله", "سنن أبي داود"),
        new DuaItem("اللهم احفظ أهل غزة بحفظك، واكلأهم بعينك التي لا تنام، وفرّج كربهم واكتب لهم الأمن والسلام", "دعاء عام"),
        new DuaItem("اللهم صلِّ على محمد وعلى آل محمد، كما صليت على آل إبراهيم، إنك حميد مجيد", "صحيح البخاري")
    };

    private static final Random RANDOM = new Random();

    private HassanaDuaBank() {}

    public static DuaItem get(int index) {
        if (ITEMS.length == 0) {
            return new DuaItem("رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ", "سورة البقرة: 201");
        }
        int safe = ((index % ITEMS.length) + ITEMS.length) % ITEMS.length;
        return ITEMS[safe];
    }

    public static int nextRandomIndex(int current) {
        if (ITEMS.length <= 1) return 0;
        int next = RANDOM.nextInt(ITEMS.length);
        if (next == current) {
            next = (current + 1 + RANDOM.nextInt(ITEMS.length - 1)) % ITEMS.length;
        }
        return next;
    }
}
`,
    'HassanaWidgetTextRenderer.java': `package com.hassana.app;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextDirectionHeuristics;
import android.text.TextPaint;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.content.res.ResourcesCompat;
import java.util.HashMap;
import java.util.Map;

public final class HassanaWidgetTextRenderer {
    public static final String FONT_ALEXANDRIA_MEDIUM = "alexandria_medium.ttf";
    public static final String FONT_ALEXANDRIA_SEMIBOLD = "alexandria_semibold.ttf";
    public static final String FONT_IBM_REGULAR = "ibm_plex_sans_arabic_regular.ttf";
    public static final String FONT_IBM_MEDIUM = "ibm_plex_sans_arabic_medium.ttf";
    public static final String FONT_AMIRI_QURAN = "amiri_quran.ttf";

    private static final Map<String, Typeface> CACHE = new HashMap<>();

    private HassanaWidgetTextRenderer() {}

    public static synchronized Typeface getTypeface(Context context, String fontFile) {
        Typeface cached = CACHE.get(fontFile);
        if (cached != null) return cached;

        Typeface tf = null;
        try {
            tf = Typeface.createFromAsset(context.getAssets(), "widget_fonts/" + fontFile);
        } catch (Throwable ignored) {}

        if (tf == null) {
            try {
                String resName = fontFile.replace(".ttf", "").replace(".otf", "");
                int resId = context.getResources().getIdentifier(resName, "font", context.getPackageName());
                if (resId != 0) {
                    tf = ResourcesCompat.getFont(context, resId);
                }
            } catch (Throwable ignored) {}
        }

        if (tf == null) {
            tf = Typeface.DEFAULT;
        }
        CACHE.put(fontFile, tf);
        return tf;
    }

    public static int resolveContentWidthDp(AppWidgetManager mgr, int widgetId, int horizontalPaddingDp, int fallbackDp) {
        try {
            Bundle opts = mgr.getAppWidgetOptions(widgetId);
            if (opts != null) {
                int minW = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
                if (minW > horizontalPaddingDp + 80) {
                    return Math.max(160, Math.min(380, minW - horizontalPaddingDp));
                }
            }
        } catch (Throwable ignored) {}
        return fallbackDp;
    }

    public static int[] resolveWidgetSizeDp(AppWidgetManager mgr, Context context, int widgetId, int fallbackW, int fallbackH) {
        int w = fallbackW;
        int h = fallbackH;
        try {
            Bundle opts = mgr.getAppWidgetOptions(widgetId);
            if (opts != null) {
                boolean isLand = context.getResources().getConfiguration().orientation == android.content.res.Configuration.ORIENTATION_LANDSCAPE;
                int minW = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
                int maxW = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0);
                int minH = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
                int maxH = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
                int candW = isLand ? (maxW > 0 ? maxW : minW) : (minW > 0 ? minW : maxW);
                int candH = isLand ? (minH > 0 ? minH : maxH) : (maxH > 0 ? maxH : minH);
                if (candW > 120) w = candW;
                if (candH > 100) h = candH;
            }
        } catch (Throwable ignored) {}
        return new int[]{w, h};
    }

    public static Bitmap renderDotBitmap(Context context, float diameterDp, int color) {
        try {
            float density = context.getResources().getDisplayMetrics().density;
            float scale = Math.max(1.5f, Math.min(density > 0f ? density : 2.0f, 3.0f));
            int sizePx = Math.max(8, Math.round(diameterDp * scale));
            Bitmap bmp = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888);
            bmp.setDensity(Math.round(DisplayMetrics.DENSITY_DEFAULT * scale));
            Canvas canvas = new Canvas(bmp);
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setColor(color);
            float r = sizePx * 0.45f;
            canvas.drawCircle(sizePx * 0.5f, sizePx * 0.5f, r, p);
            return bmp;
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static StaticLayout buildLayout(
            CharSequence text,
            TextPaint paint,
            int widthPx,
            Layout.Alignment alignment,
            int maxLines,
            float lineMult
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            return StaticLayout.Builder.obtain(text, 0, text.length(), paint, widthPx)
                    .setAlignment(alignment)
                    .setTextDirection(TextDirectionHeuristics.RTL)
                    .setIncludePad(true)
                    .setLineSpacing(0f, lineMult)
                    .setMaxLines(Math.max(1, maxLines))
                    .setEllipsize(TextUtils.TruncateAt.END)
                    .build();
        }
        return new StaticLayout(text, paint, widthPx, alignment, lineMult, 0f, true);
    }

    public static Bitmap renderTextBitmap(
            Context context,
            String text,
            String fontFile,
            float textSizeDp,
            int textColor,
            int maxWidthDp,
            int maxLines,
            Layout.Alignment alignment,
            float lineMult
    ) {
        if (text == null || text.trim().isEmpty()) return null;
        try {
            float density = context.getResources().getDisplayMetrics().density;
            float scale = Math.max(1.5f, Math.min(density > 0f ? density : 2.0f, 2.5f));

            TextPaint paint = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
            paint.setColor(textColor);
            paint.setTypeface(getTypeface(context, fontFile));
            paint.setTextSize(textSizeDp * scale);

            int availPx = Math.max(24, Math.round(maxWidthDp * scale));
            StaticLayout measureLayout = buildLayout(text, paint, availPx, alignment, maxLines, lineMult);

            float maxLineW = 0f;
            int lineCount = measureLayout.getLineCount();
            for (int i = 0; i < lineCount; i++) {
                float lw = Math.max(measureLayout.getLineWidth(i), measureLayout.getLineMax(i));
                if (lw > maxLineW) maxLineW = lw;
            }
            int tightPx = Math.max(16, Math.min(availPx, (int) Math.ceil(maxLineW) + 2));
            StaticLayout finalLayout = tightPx < availPx
                    ? buildLayout(text, paint, tightPx, alignment, maxLines, lineMult)
                    : measureLayout;

            int padX = Math.max(2, Math.round(2f * scale));
            int padY = Math.max(2, Math.round(3f * scale));
            int bmpW = Math.max(4, finalLayout.getWidth() + padX * 2);
            int bmpH = Math.max(4, finalLayout.getHeight() + padY * 2);

            Bitmap bmp = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888);
            bmp.setDensity(Math.round(DisplayMetrics.DENSITY_DEFAULT * scale));
            Canvas canvas = new Canvas(bmp);
            canvas.translate(padX, padY);
            finalLayout.draw(canvas);
            return bmp;
        } catch (Throwable ignored) {
            return null;
        }
    }

    public static boolean applyBitmapText(
            RemoteViews views,
            Context context,
            int imageViewId,
            int fallbackTextViewId,
            String text,
            String fontFile,
            float textSizeDp,
            int textColor,
            int maxWidthDp,
            int maxLines,
            Layout.Alignment alignment,
            float lineMult
    ) {
        views.setTextViewText(fallbackTextViewId, text != null ? text : "");
        Bitmap bmp = renderTextBitmap(context, text, fontFile, textSizeDp, textColor, maxWidthDp, maxLines, alignment, lineMult);
        if (bmp != null) {
            views.setImageViewBitmap(imageViewId, bmp);
            views.setViewVisibility(imageViewId, View.VISIBLE);
            views.setViewVisibility(fallbackTextViewId, View.GONE);
            return true;
        }
        views.setViewVisibility(imageViewId, View.GONE);
        views.setViewVisibility(fallbackTextViewId, View.VISIBLE);
        return false;
    }
}
`,
    'HassanaWidgetUpdater.java': `package com.hassana.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.os.Build;

public final class HassanaWidgetUpdater {
    private HassanaWidgetUpdater() {}

    public static boolean isDarkTheme(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(HassanaWidgetBridgePlugin.PREFS_NAME, Context.MODE_PRIVATE);
        String mode = prefs.getString("widget_theme", "app");
        if ("dark".equals(mode)) return true;
        if ("light".equals(mode)) return false;
        if ("app".equals(mode)) {
            String appTheme = prefs.getString("app_theme", "dark");
            return !"light".equals(appTheme);
        }
        int uiMode = context.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return uiMode == Configuration.UI_MODE_NIGHT_YES;
    }

    public static int pendingFlags() {
        return PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
    }

    public static PendingIntent createAppLaunchPendingIntent(Context context, String target, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction("com.hassana.app.OPEN_WIDGET_" + target.toUpperCase());
        intent.putExtra("hassana_widget_target", target);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, requestCode, intent, pendingFlags());
    }

    public static void updateAll(Context context) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        if (mgr == null) return;

        int[] prayerIds = mgr.getAppWidgetIds(new ComponentName(context, PrayerWidgetProvider.class));
        if (prayerIds != null && prayerIds.length > 0) {
            PrayerWidgetProvider.updateWidgets(context, mgr, prayerIds);
        }

        int[] calIds = mgr.getAppWidgetIds(new ComponentName(context, CalendarWidgetProvider.class));
        if (calIds != null && calIds.length > 0) {
            CalendarWidgetProvider.updateWidgets(context, mgr, calIds);
        }

        int[] duaIds = mgr.getAppWidgetIds(new ComponentName(context, DuaWidgetProvider.class));
        if (duaIds != null && duaIds.length > 0) {
            DuaWidgetProvider.updateWidgets(context, mgr, duaIds, false);
        }

        int[] adhkarIds = mgr.getAppWidgetIds(new ComponentName(context, AdhkarWidgetProvider.class));
        if (adhkarIds != null && adhkarIds.length > 0) {
            AdhkarWidgetProvider.updateWidgets(context, mgr, adhkarIds);
        }
    }
}
`,
    'PrayerWidgetProvider.java': `package com.hassana.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.text.Layout;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class PrayerWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_REFRESH_PRAYER = "com.hassana.app.ACTION_REFRESH_PRAYER";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager appWidgetManager, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        updateWidgets(context, appWidgetManager, new int[]{appWidgetId});
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null) return;
        String action = intent.getAction();
        if (ACTION_REFRESH_PRAYER.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action) || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            if (mgr != null) {
                int[] ids = mgr.getAppWidgetIds(new ComponentName(context, PrayerWidgetProvider.class));
                if (ids != null && ids.length > 0) {
                    updateWidgets(context, mgr, ids);
                }
            }
        }
    }

    @Override
    public void onDisabled(Context context) {
        super.onDisabled(context);
        cancelNextAlarm(context);
    }

    private static PendingIntent alarmIntent(Context context) {
        Intent intent = new Intent(context, PrayerWidgetProvider.class);
        intent.setAction(ACTION_REFRESH_PRAYER);
        return PendingIntent.getBroadcast(context, 4101, intent, HassanaWidgetUpdater.pendingFlags());
    }

    private static PendingIntent minuteTickIntent(Context context) {
        Intent intent = new Intent(context, PrayerWidgetProvider.class);
        intent.setAction(ACTION_REFRESH_PRAYER);
        return PendingIntent.getBroadcast(context, 4103, intent, HassanaWidgetUpdater.pendingFlags());
    }

    private static void cancelNextAlarm(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            am.cancel(alarmIntent(context));
            am.cancel(minuteTickIntent(context));
        }
    }

    private static void scheduleMinuteTick(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        try {
            long first = SystemClock.elapsedRealtime() + 60000L;
            am.setInexactRepeating(AlarmManager.ELAPSED_REALTIME, first, 60000L, minuteTickIntent(context));
        } catch (Throwable ignored) {}
    }

    private static void scheduleNextAlarm(Context context, long triggerAtMillis) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = alarmIntent(context);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (am.canScheduleExactAlarms()) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pi);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pi);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pi);
            } else {
                am.set(AlarmManager.RTC, triggerAtMillis, pi);
            }
        } catch (Throwable ignored) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC, triggerAtMillis, pi);
            } else {
                am.set(AlarmManager.RTC, triggerAtMillis, pi);
            }
        }
    }

    public static void updateWidgets(Context context, AppWidgetManager mgr, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences(HassanaWidgetBridgePlugin.PREFS_NAME, Context.MODE_PRIVATE);
        boolean hasLoc = prefs.getBoolean("has_loc", false);
        double lat = 0.0;
        double lng = 0.0;
        if (hasLoc) {
            try {
                lat = Double.parseDouble(prefs.getString("lat", "0"));
                lng = Double.parseDouble(prefs.getString("lng", "0"));
            } catch (Throwable ignored) {
                hasLoc = false;
            }
        }
        String pmKey = prefs.getString("pm_key", "mwl");
        long now = System.currentTimeMillis();
        HassanaPrayerCalc.NextPrayer next = hasLoc ? HassanaPrayerCalc.getNextPrayer(lat, lng, pmKey, now) : null;

        PendingIntent openPrayerPi = HassanaWidgetUpdater.createAppLaunchPendingIntent(context, "prayer", 3001);

        if (next != null) {
            scheduleNextAlarm(context, next.atMillis + 2000L);
            scheduleMinuteTick(context);
        } else {
            cancelNextAlarm(context);
        }

        boolean dark = HassanaWidgetUpdater.isDarkTheme(context);
        int layoutId = dark ? R.layout.widget_prayer_dark : R.layout.widget_prayer_light;
        int textPrimary = dark ? 0xFFF1F0E6 : 0xFF202B27;
        int textMuted = dark ? 0xFF9DB3A8 : 0xFF5E6F65;
        int textAccent = dark ? 0xFFB89A62 : 0xFF82693A;

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);
            views.setOnClickPendingIntent(R.id.widget_prayer_root, openPrayerPi);

            int[] sizeDp = HassanaWidgetTextRenderer.resolveWidgetSizeDp(mgr, context, widgetId, 300, 120);
            int contentW = Math.max(170, Math.min(400, sizeDp[0] - 32));
            int contentH = Math.max(70, Math.min(220, sizeDp[1] - 28));
            float k = Math.max(0.75f, Math.min(1.08f, Math.min(contentW / 270f, contentH / 92f)));

            int leftColW = Math.max(92, Math.round(contentW * 0.48f));
            int rightColW = Math.max(88, Math.round(contentW * 0.46f));

            if (next == null) {
                views.setViewVisibility(R.id.widget_prayer_content, View.GONE);
                views.setViewVisibility(R.id.widget_prayer_empty, View.VISIBLE);
                HassanaWidgetTextRenderer.applyBitmapText(
                        views, context,
                        R.id.widget_prayer_empty_title_img, R.id.widget_prayer_empty_title,
                        "حدّد موقعك داخل حسنة لعرض الصلاة القادمة والعدّ التنازلي.",
                        HassanaWidgetTextRenderer.FONT_IBM_MEDIUM,
                        13f, textPrimary, contentW, 2, Layout.Alignment.ALIGN_NORMAL, 1.25f
                );
                HassanaWidgetTextRenderer.applyBitmapText(
                        views, context,
                        R.id.widget_prayer_empty_cta_img, R.id.widget_prayer_empty_cta,
                        "اضغط لفتح التطبيق وتحديد الموقع",
                        HassanaWidgetTextRenderer.FONT_ALEXANDRIA_MEDIUM,
                        12f, textAccent, contentW, 1, Layout.Alignment.ALIGN_NORMAL, 1.1f
                );
            } else {
                views.setViewVisibility(R.id.widget_prayer_empty, View.GONE);
                views.setViewVisibility(R.id.widget_prayer_content, View.VISIBLE);

                String timePrefix = next.isTomorrow ? "غدًا عند " : "عند ";
                String timeText = timePrefix + HassanaPrayerCalc.formatHm(next.atMillis);

                HassanaWidgetTextRenderer.applyBitmapText(
                        views, context,
                        R.id.widget_prayer_badge_img, R.id.widget_prayer_badge,
                        "الصلاة القادمة",
                        HassanaWidgetTextRenderer.FONT_IBM_MEDIUM,
                        12f * k, textAccent, leftColW, 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
                );
                HassanaWidgetTextRenderer.applyBitmapText(
                        views, context,
                        R.id.widget_prayer_name_img, R.id.widget_prayer_name,
                        next.nameAr,
                        HassanaWidgetTextRenderer.FONT_ALEXANDRIA_MEDIUM,
                        26f * k, textPrimary, leftColW, 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
                );
                HassanaWidgetTextRenderer.applyBitmapText(
                        views, context,
                        R.id.widget_prayer_time_img, R.id.widget_prayer_time,
                        timeText,
                        HassanaWidgetTextRenderer.FONT_IBM_MEDIUM,
                        13.5f * k, textPrimary, leftColW, 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
                );

                long remMs = Math.max(0L, next.atMillis - now);
                views.setViewVisibility(R.id.widget_prayer_countdown, View.GONE);
                HassanaWidgetTextRenderer.applyBitmapText(
                        views, context,
                        R.id.widget_prayer_countdown_fallback_img, R.id.widget_prayer_countdown_fallback,
                        HassanaPrayerCalc.formatRemainingShort(remMs),
                        HassanaWidgetTextRenderer.FONT_ALEXANDRIA_MEDIUM,
                        29f * k, textPrimary, rightColW, 1, Layout.Alignment.ALIGN_CENTER, 1.0f
                );
                HassanaWidgetTextRenderer.applyBitmapText(
                        views, context,
                        R.id.widget_prayer_countdown_label_img, R.id.widget_prayer_countdown_label,
                        "متبقي",
                        HassanaWidgetTextRenderer.FONT_IBM_REGULAR,
                        12f * k, textMuted, rightColW, 1, Layout.Alignment.ALIGN_CENTER, 1.0f
                );
            }
            mgr.updateAppWidget(widgetId, views);
        }
    }
}
`,
    'DuaWidgetProvider.java': `package com.hassana.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.text.Layout;
import android.widget.RemoteViews;

public class DuaWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_NEXT_DUA = "com.hassana.app.ACTION_NEXT_DUA";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds, true);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager appWidgetManager, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        updateWidgets(context, appWidgetManager, new int[]{appWidgetId}, false);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent != null && ACTION_NEXT_DUA.equals(intent.getAction())) {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            if (mgr != null) {
                int[] ids = mgr.getAppWidgetIds(new ComponentName(context, DuaWidgetProvider.class));
                if (ids != null && ids.length > 0) {
                    updateWidgets(context, mgr, ids, true);
                }
            }
        }
    }

    public static void updateWidgets(Context context, AppWidgetManager mgr, int[] appWidgetIds, boolean advanceRandom) {
        SharedPreferences prefs = context.getSharedPreferences(HassanaWidgetBridgePlugin.PREFS_NAME, Context.MODE_PRIVATE);
        int current = prefs.getInt("dua_index", -1);
        int idx = (current < 0 || advanceRandom) ? HassanaDuaBank.nextRandomIndex(current) : current;
        if (idx != current) {
            prefs.edit().putInt("dua_index", idx).apply();
        }
        HassanaDuaBank.DuaItem item = HassanaDuaBank.get(idx);

        PendingIntent openDuasPi = HassanaWidgetUpdater.createAppLaunchPendingIntent(context, "duas", 3002);
        Intent nextIntent = new Intent(context, DuaWidgetProvider.class);
        nextIntent.setAction(ACTION_NEXT_DUA);
        PendingIntent refreshPi = PendingIntent.getBroadcast(context, 4201, nextIntent, HassanaWidgetUpdater.pendingFlags());

        boolean dark = HassanaWidgetUpdater.isDarkTheme(context);
        int layoutId = dark ? R.layout.widget_dua_dark : R.layout.widget_dua_light;
        int textPrimary = dark ? 0xFFF1F0E6 : 0xFF202B27;
        int textAccent = dark ? 0xFFB89A62 : 0xFF82693A;
        int badgeText = dark ? 0xFFB89A62 : 0xFF82693A;

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);
            views.setOnClickPendingIntent(R.id.widget_dua_root, openDuasPi);
            views.setOnClickPendingIntent(R.id.widget_dua_refresh, refreshPi);

            int contentW = HassanaWidgetTextRenderer.resolveContentWidthDp(mgr, widgetId, 34, 270);

            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_dua_badge_img, R.id.widget_dua_badge,
                    "حسنة · دعاء",
                    HassanaWidgetTextRenderer.FONT_ALEXANDRIA_MEDIUM,
                    11f, badgeText, 160, 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
            );
            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_dua_text_img, R.id.widget_dua_text,
                    item.text,
                    HassanaWidgetTextRenderer.FONT_IBM_MEDIUM,
                    14.5f, textPrimary, contentW, 4, Layout.Alignment.ALIGN_NORMAL, 1.32f
            );
            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_dua_source_img, R.id.widget_dua_source,
                    item.source,
                    HassanaWidgetTextRenderer.FONT_IBM_MEDIUM,
                    11.5f, textAccent, contentW, 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
            );
            mgr.updateAppWidget(widgetId, views);
        }
    }
}
`,
    'AdhkarWidgetProvider.java': `package com.hassana.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.text.Layout;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

public class AdhkarWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_REFRESH_ADHKAR = "com.hassana.app.ACTION_REFRESH_ADHKAR";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager appWidgetManager, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        updateWidgets(context, appWidgetManager, new int[]{appWidgetId});
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent != null && (ACTION_REFRESH_ADHKAR.equals(intent.getAction()) || Intent.ACTION_TIME_CHANGED.equals(intent.getAction()))) {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            if (mgr != null) {
                int[] ids = mgr.getAppWidgetIds(new ComponentName(context, AdhkarWidgetProvider.class));
                if (ids != null && ids.length > 0) {
                    updateWidgets(context, mgr, ids);
                }
            }
        }
    }

    public static void updateWidgets(Context context, AppWidgetManager mgr, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences(HassanaWidgetBridgePlugin.PREFS_NAME, Context.MODE_PRIVATE);
        Calendar now = Calendar.getInstance();
        int hour = now.get(Calendar.HOUR_OF_DAY);
        String todayKey = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now.getTime());
        String savedDay = prefs.getString("progress_day", "");
        boolean sameDay = todayKey.equals(savedDay);

        String eyebrow;
        int done = 0;
        int total = 0;
        if (hour >= 21 || hour < 3) {
            eyebrow = "حسنة · أذكار النوم";
            if (sameDay) {
                done = prefs.getInt("sleep_done", 0);
                total = prefs.getInt("sleep_total", 8);
            }
        } else if (hour < 6) {
            eyebrow = "حسنة · أذكار الاستيقاظ";
            if (sameDay) {
                done = prefs.getInt("wake_done", 0);
                total = prefs.getInt("wake_total", 2);
            }
        } else if (hour < 15) {
            eyebrow = "حسنة · أذكار الصباح";
            if (sameDay) {
                done = prefs.getInt("morning_done", 0);
                total = prefs.getInt("morning_total", 22);
            }
        } else {
            eyebrow = "حسنة · أذكار المساء";
            if (sameDay) {
                done = prefs.getInt("evening_done", 0);
                total = prefs.getInt("evening_total", 22);
            }
        }

        String title = "ابدأ أذكارك";
        String sub = "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ";
        String subFont = HassanaWidgetTextRenderer.FONT_AMIRI_QURAN;
        float subSize = 14.5f;
        if (total > 0 && done >= total) {
            title = "أتممت وردك اليوم";
            sub = "تقبّل الله منك · اضغط لمراجعة أذكارك";
            subFont = HassanaWidgetTextRenderer.FONT_IBM_REGULAR;
            subSize = 13f;
        } else if (total > 0 && done > 0) {
            title = "واصل أذكارك";
            sub = String.format(Locale.US, "أنجزت %d من %d · حصن يومك بالذكر", done, total);
            subFont = HassanaWidgetTextRenderer.FONT_IBM_REGULAR;
            subSize = 13f;
        }

        PendingIntent openDailyPi = HassanaWidgetUpdater.createAppLaunchPendingIntent(context, "daily", 3003);

        boolean dark = HassanaWidgetUpdater.isDarkTheme(context);
        int layoutId = dark ? R.layout.widget_adhkar_dark : R.layout.widget_adhkar_light;
        int textPrimary = dark ? 0xFFF1F0E6 : 0xFF202B27;
        int textMuted = dark ? 0xFF9DB3A8 : 0xFF5E6F65;
        int badgeText = dark ? 0xFFB89A62 : 0xFF82693A;
        int ctaText = dark ? 0xFFB89A62 : 0xFFF1ECD9;

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);
            views.setOnClickPendingIntent(R.id.widget_adhkar_root, openDailyPi);

            int contentW = HassanaWidgetTextRenderer.resolveContentWidthDp(mgr, widgetId, 34, 270);

            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_adhkar_eyebrow_img, R.id.widget_adhkar_eyebrow,
                    eyebrow,
                    HassanaWidgetTextRenderer.FONT_ALEXANDRIA_MEDIUM,
                    11f, badgeText, 180, 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
            );
            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_adhkar_cta_img, R.id.widget_adhkar_cta,
                    "أذكاري",
                    HassanaWidgetTextRenderer.FONT_ALEXANDRIA_SEMIBOLD,
                    12f, ctaText, 100, 1, Layout.Alignment.ALIGN_CENTER, 1.0f
            );
            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_adhkar_title_img, R.id.widget_adhkar_title,
                    title,
                    HassanaWidgetTextRenderer.FONT_ALEXANDRIA_SEMIBOLD,
                    19f, textPrimary, contentW, 1, Layout.Alignment.ALIGN_CENTER, 1.0f
            );
            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_adhkar_sub_img, R.id.widget_adhkar_sub,
                    sub,
                    subFont,
                    subSize, textMuted, contentW, 2, Layout.Alignment.ALIGN_CENTER, 1.2f
            );
            mgr.updateAppWidget(widgetId, views);
        }
    }
}
`,
  };
}

function configureAndroidWidgets(androidDir) {
  const mainDir = path.join(androidDir, 'app', 'src', 'main');
  const resDir = path.join(mainDir, 'res');
  const javaAppDir = path.join(mainDir, 'java', 'com', 'hassana', 'app');

  if (!fs.existsSync(mainDir)) return false;

  const drawableDir = path.join(resDir, 'drawable');
  const drawableNightDir = path.join(resDir, 'drawable-night');
  const fontDir = path.join(resDir, 'font');
  const assetFontsDir = path.join(mainDir, 'assets', 'widget_fonts');
  const layoutDir = path.join(resDir, 'layout');
  const xmlDir = path.join(resDir, 'xml');
  const valuesDir = path.join(resDir, 'values');
  const valuesNightDir = path.join(resDir, 'values-night');
  const valuesArDir = path.join(resDir, 'values-ar');

  [
    drawableDir,
    drawableNightDir,
    fontDir,
    assetFontsDir,
    layoutDir,
    xmlDir,
    valuesDir,
    valuesNightDir,
    valuesArDir,
    javaAppDir,
  ].forEach((dir) => {
    fs.mkdirSync(dir, { recursive: true });
  });

  for (const [name, content] of Object.entries(getWidgetDrawablesLight())) {
    fs.writeFileSync(path.join(drawableDir, name), content, 'utf8');
    fs.writeFileSync(path.join(drawableDir, name.replace(/\.xml$/, '_light.xml')), content, 'utf8');
  }
  for (const [name, content] of Object.entries(getWidgetDrawablesDark())) {
    fs.writeFileSync(path.join(drawableNightDir, name), content, 'utf8');
    fs.writeFileSync(path.join(drawableDir, name.replace(/\.xml$/, '_dark.xml')), content, 'utf8');
  }

  const fontsSrcDir = path.join(path.resolve(__dirname, '..'), 'assets', 'fonts');
  if (fs.existsSync(fontsSrcDir)) {
    for (const file of fs.readdirSync(fontsSrcDir)) {
      if (file.endsWith('.ttf') || file.endsWith('.otf')) {
        fs.copyFileSync(path.join(fontsSrcDir, file), path.join(fontDir, file));
        fs.copyFileSync(path.join(fontsSrcDir, file), path.join(assetFontsDir, file));
      }
    }
  }

  for (const [name, content] of Object.entries(getWidgetLayouts())) {
    fs.writeFileSync(path.join(layoutDir, name), content, 'utf8');
  }
  for (const [name, content] of Object.entries(getWidgetProviderInfos())) {
    fs.writeFileSync(path.join(xmlDir, name), content, 'utf8');
  }
  const stringsXml = getWidgetStringsXml();
  fs.writeFileSync(path.join(valuesDir, 'widget_strings.xml'), stringsXml, 'utf8');
  fs.writeFileSync(path.join(valuesArDir, 'widget_strings.xml'), stringsXml, 'utf8');
  fs.writeFileSync(path.join(valuesDir, 'widget_dimens.xml'), getWidgetDimensXml(), 'utf8');
  fs.writeFileSync(path.join(valuesDir, 'widget_styles.xml'), getWidgetStylesXml(), 'utf8');
  fs.writeFileSync(path.join(valuesDir, 'widget_colors.xml'), getWidgetColorsLight(), 'utf8');
  fs.writeFileSync(path.join(valuesNightDir, 'widget_colors.xml'), getWidgetColorsDark(), 'utf8');

  for (const [name, content] of Object.entries(getJavaSources())) {
    fs.writeFileSync(path.join(javaAppDir, name), content, 'utf8');
  }

  return true;
}

module.exports = {
  patchAndroidManifestWidgets,
  configureAndroidWidgets,
  getWidgetStringsXml,
  getWidgetDimensXml,
  getWidgetStylesXml,
  getWidgetColorsLight,
  getWidgetColorsDark,
  getWidgetDrawables,
  getWidgetDrawablesLight,
  getWidgetDrawablesDark,
  getWidgetLayouts,
  getWidgetProviderInfos,
  getJavaSources,
  themeWidgetLayoutXml,
};
