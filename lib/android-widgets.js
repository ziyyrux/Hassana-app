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
    /\s*<receiver\b[\s\S]*?(?:PrayerWidgetProvider|DuaWidgetProvider|AdhkarWidgetProvider)[\s\S]*?<\/receiver>/g,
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
    <string name="widget_dua_label">حسنة – دعاء عشوائي</string>
    <string name="widget_dua_description">يعرض دعاءً مختارًا متجددًا مع إمكانية تغييره بضغطة واحدة.</string>
    <string name="widget_adhkar_label">حسنة – ابدأ أذكارك</string>
    <string name="widget_adhkar_description">اختصار سريع يفتح أذكارك اليومية مباشرة بضغطة واحدة.</string>
</resources>
`;
}

function getWidgetColorsLight() {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="widget_text_primary">#202B27</color>
    <color name="widget_text_muted">#78877E</color>
    <color name="widget_text_accent">#8D7035</color>
    <color name="widget_badge_text">#8D7035</color>
    <color name="widget_cta_text">#F1ECD9</color>
</resources>
`;
}

function getWidgetColorsDark() {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="widget_text_primary">#F1ECD9</color>
    <color name="widget_text_muted">#B7C4BC</color>
    <color name="widget_text_accent">#E2C77D</color>
    <color name="widget_badge_text">#E2C77D</color>
    <color name="widget_cta_text">#E2C77D</color>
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
        android:endColor="#F7F6F0" />
    <corners android:radius="20dp" />
    <stroke
        android:width="1dp"
        android:color="#E7E5D9" />
</shape>
`,
    'widget_bg_badge.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#24B49A63" />
    <corners android:radius="99dp" />
    <stroke
        android:width="1dp"
        android:color="#59B49A63" />
</shape>
`,
    'widget_btn_circle.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F2EFE6" />
    <corners android:radius="99dp" />
    <stroke
        android:width="1dp"
        android:color="#E7E5D9" />
</shape>
`,
    'widget_btn_primary.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#123C32" />
    <corners android:radius="99dp" />
    <stroke
        android:width="1dp"
        android:color="#1B5143" />
</shape>
`,
    'widget_countdown_box.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F2EFE6" />
    <corners android:radius="14dp" />
    <stroke
        android:width="1dp"
        android:color="#E7E5D9" />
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
        android:strokeColor="#8D7035"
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
        android:fillColor="#8D7035"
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
        android:fillColor="#8D7035"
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
        android:strokeColor="#8D7035"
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
        android:startColor="#123C32"
        android:endColor="#0B231D" />
    <corners android:radius="20dp" />
    <stroke
        android:width="1dp"
        android:color="#264E43" />
</shape>
`,
    'widget_bg_badge.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#22D6B86C" />
    <corners android:radius="99dp" />
    <stroke
        android:width="1dp"
        android:color="#4DB49A63" />
</shape>
`,
    'widget_btn_circle.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#18463B" />
    <corners android:radius="99dp" />
    <stroke
        android:width="1dp"
        android:color="#2C6052" />
</shape>
`,
    'widget_btn_primary.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#18463B" />
    <corners android:radius="99dp" />
    <stroke
        android:width="1dp"
        android:color="#2C6052" />
</shape>
`,
    'widget_countdown_box.xml': `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#18463B" />
    <corners android:radius="14dp" />
    <stroke
        android:width="1dp"
        android:color="#2C6052" />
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
        android:strokeColor="#E2C77D"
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
        android:fillColor="#E2C77D"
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
        android:fillColor="#E2C77D"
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
        android:strokeColor="#E2C77D"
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
        android:strokeColor="#E2C77D"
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
        widget_text_primary: '#F1ECD9',
        widget_text_muted: '#B7C4BC',
        widget_text_accent: '#E2C77D',
        widget_badge_text: '#E2C77D',
        widget_cta_text: '#E2C77D',
      }
    : {
        widget_text_primary: '#202B27',
        widget_text_muted: '#78877E',
        widget_text_accent: '#8D7035',
        widget_badge_text: '#8D7035',
        widget_cta_text: '#F1ECD9',
      };

  return xml
    .replace(
      /@drawable\/(widget_bg_card|widget_bg_badge|widget_btn_circle|widget_btn_primary|widget_countdown_box|ic_widget_dhikr|ic_widget_prayer|ic_widget_spark|ic_widget_refresh|ic_widget_book)\b/g,
      `@drawable/$1${suffix}`
    )
    .replace(/\n\s*android:tint="@color\/[^"]+"\s*/g, '\n')
    .replace(/\n\s*android:tintMode="src_in"\s*/g, '\n')
    .replace(/@color\/(widget_text_primary|widget_text_muted|widget_text_accent|widget_badge_text|widget_cta_text)\b/g, (_, key) => palette[key]);
}

function getWidgetLayouts() {
  const prayerBase = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_prayer_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_card"
    android:layoutDirection="rtl"
    android:orientation="vertical"
    android:paddingLeft="16dp"
    android:paddingTop="14dp"
    android:paddingRight="16dp"
    android:paddingBottom="14dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:background="@drawable/widget_bg_badge"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="11dp"
            android:paddingTop="5dp"
            android:paddingRight="11dp"
            android:paddingBottom="5dp">

            <ImageView
                android:layout_width="13dp"
                android:layout_height="13dp"
                android:contentDescription="@null"
                android:src="@drawable/ic_widget_prayer" />

            <ImageView
                android:id="@+id/widget_prayer_badge_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:adjustViewBounds="true"
                android:contentDescription="حسنة · الصلاة القادمة"
                android:tint="@color/widget_badge_text"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_prayer_badge"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:fontFamily="@font/alexandria_medium"
                android:text="حسنة · الصلاة القادمة"
                android:textColor="@color/widget_badge_text"
                android:textDirection="rtl"
                android:textSize="11sp" />
        </LinearLayout>

        <TextView
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1" />

        <ImageButton
            android:id="@+id/widget_prayer_refresh"
            android:layout_width="32dp"
            android:layout_height="32dp"
            android:background="@drawable/widget_btn_circle"
            android:contentDescription="تحديث مواقيت الصلاة"
            android:padding="7dp"
            android:scaleType="centerInside"
            android:src="@drawable/ic_widget_refresh" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/widget_prayer_content"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_marginTop="10dp"
        android:layout_weight="1"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical">

            <ImageView
                android:id="@+id/widget_prayer_name_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_gravity="start"
                android:adjustViewBounds="true"
                android:contentDescription="@null"
                android:tint="@color/widget_text_primary"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_prayer_name"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:fontFamily="@font/alexandria_semibold"
                android:text="الفجر"
                android:textColor="@color/widget_text_primary"
                android:textDirection="rtl"
                android:textSize="22sp" />

            <ImageView
                android:id="@+id/widget_prayer_time_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_gravity="start"
                android:layout_marginTop="2dp"
                android:adjustViewBounds="true"
                android:contentDescription="@null"
                android:tint="@color/widget_text_accent"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_prayer_time"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:fontFamily="@font/ibm_plex_sans_arabic_medium"
                android:text="عند 05:00"
                android:textColor="@color/widget_text_accent"
                android:textDirection="rtl"
                android:textSize="13sp" />

            <ImageView
                android:id="@+id/widget_prayer_date_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_gravity="start"
                android:layout_marginTop="2dp"
                android:adjustViewBounds="true"
                android:contentDescription="@null"
                android:tint="@color/widget_text_muted"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_prayer_date"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:ellipsize="end"
                android:fontFamily="@font/ibm_plex_sans_arabic_regular"
                android:maxLines="1"
                android:textColor="@color/widget_text_muted"
                android:textDirection="rtl"
                android:textSize="11.5sp" />
        </LinearLayout>

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="10dp"
            android:background="@drawable/widget_countdown_box"
            android:gravity="center"
            android:minWidth="116dp"
            android:orientation="vertical"
            android:paddingLeft="14dp"
            android:paddingTop="9dp"
            android:paddingRight="14dp"
            android:paddingBottom="9dp">

            <ImageView
                android:id="@+id/widget_prayer_countdown_label_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_gravity="center_horizontal"
                android:adjustViewBounds="true"
                android:contentDescription="متبقي"
                android:tint="@color/widget_text_muted"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_prayer_countdown_label"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:fontFamily="@font/ibm_plex_sans_arabic_medium"
                android:text="متبقي"
                android:textColor="@color/widget_text_muted"
                android:textSize="11sp" />

            <Chronometer
                android:id="@+id/widget_prayer_countdown"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:fontFamily="@font/alexandria_semibold"
                android:textColor="@color/widget_text_primary"
                android:textSize="19sp" />

            <ImageView
                android:id="@+id/widget_prayer_countdown_fallback_img"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_gravity="center_horizontal"
                android:layout_marginTop="2dp"
                android:adjustViewBounds="true"
                android:contentDescription="@null"
                android:tint="@color/widget_text_primary"
                android:tintMode="src_in"
                android:visibility="gone" />

            <TextView
                android:id="@+id/widget_prayer_countdown_fallback"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:fontFamily="@font/alexandria_semibold"
                android:textColor="@color/widget_text_primary"
                android:textSize="17sp"
                android:visibility="gone" />
        </LinearLayout>
    </LinearLayout>

    <LinearLayout
        android:id="@+id/widget_prayer_empty"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_marginTop="8dp"
        android:layout_weight="1"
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
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_card"
    android:layoutDirection="rtl"
    android:orientation="vertical"
    android:paddingLeft="16dp"
    android:paddingTop="14dp"
    android:paddingRight="16dp"
    android:paddingBottom="14dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:background="@drawable/widget_bg_badge"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="11dp"
            android:paddingTop="5dp"
            android:paddingRight="11dp"
            android:paddingBottom="5dp">

            <ImageView
                android:layout_width="13dp"
                android:layout_height="13dp"
                android:contentDescription="@null"
                android:src="@drawable/ic_widget_prayer" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:fontFamily="@font/alexandria_medium"
                android:text="حسنة · الصلاة القادمة"
                android:textColor="@color/widget_badge_text"
                android:textDirection="rtl"
                android:textSize="11sp" />
        </LinearLayout>

        <TextView
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1" />

        <ImageView
            android:layout_width="32dp"
            android:layout_height="32dp"
            android:background="@drawable/widget_btn_circle"
            android:contentDescription="@null"
            android:padding="7dp"
            android:scaleType="centerInside"
            android:src="@drawable/ic_widget_refresh" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_marginTop="10dp"
        android:layout_weight="1"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical">

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:fontFamily="@font/alexandria_semibold"
                android:text="الفجر"
                android:textColor="@color/widget_text_primary"
                android:textDirection="rtl"
                android:textSize="22sp" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:fontFamily="@font/ibm_plex_sans_arabic_medium"
                android:text="غدًا عند 06:15"
                android:textColor="@color/widget_text_accent"
                android:textDirection="rtl"
                android:textSize="13sp" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:fontFamily="@font/ibm_plex_sans_arabic_regular"
                android:text="الأحد 6 ديسمبر"
                android:textColor="@color/widget_text_muted"
                android:textDirection="rtl"
                android:textSize="11.5sp" />
        </LinearLayout>

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="10dp"
            android:background="@drawable/widget_countdown_box"
            android:gravity="center"
            android:minWidth="116dp"
            android:orientation="vertical"
            android:paddingLeft="14dp"
            android:paddingTop="9dp"
            android:paddingRight="14dp"
            android:paddingBottom="9dp">

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:fontFamily="@font/ibm_plex_sans_arabic_medium"
                android:text="متبقي"
                android:textColor="@color/widget_text_muted"
                android:textSize="11sp" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:fontFamily="@font/alexandria_semibold"
                android:text="09:25:10"
                android:textColor="@color/widget_text_primary"
                android:textSize="19sp" />
        </LinearLayout>
    </LinearLayout>
</LinearLayout>
`;
  const duaBase = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_dua_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_card"
    android:layoutDirection="rtl"
    android:orientation="vertical"
    android:paddingLeft="16dp"
    android:paddingTop="14dp"
    android:paddingRight="16dp"
    android:paddingBottom="14dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:background="@drawable/widget_bg_badge"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="11dp"
            android:paddingTop="5dp"
            android:paddingRight="11dp"
            android:paddingBottom="5dp">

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
            android:layout_width="32dp"
            android:layout_height="32dp"
            android:background="@drawable/widget_btn_circle"
            android:contentDescription="دعاء آخر"
            android:padding="7dp"
            android:scaleType="centerInside"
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
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/widget_bg_card"
    android:layoutDirection="rtl"
    android:orientation="vertical"
    android:paddingLeft="16dp"
    android:paddingTop="14dp"
    android:paddingRight="16dp"
    android:paddingBottom="14dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:background="@drawable/widget_bg_badge"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingLeft="11dp"
            android:paddingTop="5dp"
            android:paddingRight="11dp"
            android:paddingBottom="5dp">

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

  return {
    'widget_prayer.xml': prayerBase,
    'widget_prayer_light.xml': themeWidgetLayoutXml(prayerBase, 'light'),
    'widget_prayer_dark.xml': themeWidgetLayoutXml(prayerBase, 'dark'),
    'widget_prayer_preview.xml': prayerPreviewBase,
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
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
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

    public static String formatHm(long millis) {
        SimpleDateFormat fmt = new SimpleDateFormat("HH:mm", Locale.US);
        return fmt.format(new Date(millis));
    }

    public static String formatRemainingShort(long millis) {
        long totalSec = Math.max(0L, millis / 1000L);
        long h = totalSec / 3600L;
        long m = (totalSec % 3600L) / 60L;
        if (h > 0) {
            return String.format(Locale.US, "%d:%02d", h, m);
        }
        long s = totalSec % 60L;
        return String.format(Locale.US, "%02d:%02d", m, s);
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

    private static void cancelNextAlarm(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            am.cancel(alarmIntent(context));
        }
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

        String dateLabel = new SimpleDateFormat("EEE d MMM", new Locale("ar")).format(new Date(now));
        PendingIntent openPrayerPi = HassanaWidgetUpdater.createAppLaunchPendingIntent(context, "prayer", 3001);

        Intent refreshIntent = new Intent(context, PrayerWidgetProvider.class);
        refreshIntent.setAction(ACTION_REFRESH_PRAYER);
        PendingIntent refreshPi = PendingIntent.getBroadcast(context, 4102, refreshIntent, HassanaWidgetUpdater.pendingFlags());

        if (next != null) {
            scheduleNextAlarm(context, next.atMillis + 2000L);
        } else {
            cancelNextAlarm(context);
        }

        boolean dark = HassanaWidgetUpdater.isDarkTheme(context);
        int layoutId = dark ? R.layout.widget_prayer_dark : R.layout.widget_prayer_light;
        int textPrimary = dark ? 0xFFF1ECD9 : 0xFF202B27;
        int textMuted = dark ? 0xFFB7C4BC : 0xFF78877E;
        int textAccent = dark ? 0xFFE2C77D : 0xFF8D7035;
        int badgeText = dark ? 0xFFE2C77D : 0xFF8D7035;

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);
            views.setOnClickPendingIntent(R.id.widget_prayer_root, openPrayerPi);
            views.setOnClickPendingIntent(R.id.widget_prayer_refresh, refreshPi);

            int contentW = HassanaWidgetTextRenderer.resolveContentWidthDp(mgr, widgetId, 34, 270);
            int leftColW = Math.max(100, contentW - 126);

            HassanaWidgetTextRenderer.applyBitmapText(
                    views, context,
                    R.id.widget_prayer_badge_img, R.id.widget_prayer_badge,
                    "حسنة · الصلاة القادمة",
                    HassanaWidgetTextRenderer.FONT_ALEXANDRIA_MEDIUM,
                    11f, badgeText, 180, 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
            );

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
                        R.id.widget_prayer_name_img, R.id.widget_prayer_name,
                        next.nameAr,
                        HassanaWidgetTextRenderer.FONT_ALEXANDRIA_SEMIBOLD,
                        22f, textPrimary, leftColW, 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
                );
                HassanaWidgetTextRenderer.applyBitmapText(
                        views, context,
                        R.id.widget_prayer_time_img, R.id.widget_prayer_time,
                        timeText,
                        HassanaWidgetTextRenderer.FONT_IBM_MEDIUM,
                        13f, textAccent, leftColW, 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
                );
                HassanaWidgetTextRenderer.applyBitmapText(
                        views, context,
                        R.id.widget_prayer_date_img, R.id.widget_prayer_date,
                        dateLabel,
                        HassanaWidgetTextRenderer.FONT_IBM_REGULAR,
                        11.5f, textMuted, leftColW, 1, Layout.Alignment.ALIGN_NORMAL, 1.0f
                );
                HassanaWidgetTextRenderer.applyBitmapText(
                        views, context,
                        R.id.widget_prayer_countdown_label_img, R.id.widget_prayer_countdown_label,
                        "متبقي",
                        HassanaWidgetTextRenderer.FONT_IBM_MEDIUM,
                        11f, textMuted, 96, 1, Layout.Alignment.ALIGN_CENTER, 1.0f
                );

                long remMs = Math.max(0L, next.atMillis - now);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    views.setViewVisibility(R.id.widget_prayer_countdown, View.VISIBLE);
                    views.setViewVisibility(R.id.widget_prayer_countdown_fallback, View.GONE);
                    views.setViewVisibility(R.id.widget_prayer_countdown_fallback_img, View.GONE);
                    views.setChronometerCountDown(R.id.widget_prayer_countdown, true);
                    views.setChronometer(R.id.widget_prayer_countdown, SystemClock.elapsedRealtime() + remMs, null, true);
                } else {
                    views.setViewVisibility(R.id.widget_prayer_countdown, View.GONE);
                    HassanaWidgetTextRenderer.applyBitmapText(
                            views, context,
                            R.id.widget_prayer_countdown_fallback_img, R.id.widget_prayer_countdown_fallback,
                            HassanaPrayerCalc.formatRemainingShort(remMs),
                            HassanaWidgetTextRenderer.FONT_ALEXANDRIA_SEMIBOLD,
                            17f, textPrimary, 96, 1, Layout.Alignment.ALIGN_CENTER, 1.0f
                    );
                }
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
        int textPrimary = dark ? 0xFFF1ECD9 : 0xFF202B27;
        int textAccent = dark ? 0xFFE2C77D : 0xFF8D7035;
        int badgeText = dark ? 0xFFE2C77D : 0xFF8D7035;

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
        int textPrimary = dark ? 0xFFF1ECD9 : 0xFF202B27;
        int textMuted = dark ? 0xFFB7C4BC : 0xFF78877E;
        int badgeText = dark ? 0xFFE2C77D : 0xFF8D7035;
        int ctaText = dark ? 0xFFE2C77D : 0xFFF1ECD9;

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
  getWidgetColorsLight,
  getWidgetColorsDark,
  getWidgetDrawables,
  getWidgetDrawablesLight,
  getWidgetDrawablesDark,
  getWidgetLayouts,
  getWidgetProviderInfos,
  getJavaSources,
};
