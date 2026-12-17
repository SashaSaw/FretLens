package app.fretlens.practice;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.view.WindowInsets;
import java.io.IOException;

public final class MainActivity extends Activity {
    private WebView browser;
    private ValueCallback<Uri[]> picker;
    private static final String PAGE="https://appassets.androidplatform.net/index.html";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        browser=new WebView(this);
        browser.setBackgroundColor(0xff101214);
        WebSettings settings=browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        browser.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r) {
                return !PAGE.equals(r.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r) {
                if(PAGE.equals(r.getUrl().toString())) {
                    try {return new WebResourceResponse("text/html","utf-8",getAssets().open("index.html"));}
                    catch(IOException err){throw new IllegalStateException(err);}
                }
                return null;
            }
        });
        browser.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(picker!=null)picker.onReceiveValue(null);
                picker=callback;
                Intent request=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                request.addCategory(Intent.CATEGORY_OPENABLE);
                String[] types=params.getAcceptTypes();
                request.setType(types.length>0 && types[0].startsWith("video/")?"video/*":"*/*");
                startActivityForResult(request,12);
                return true;
            }
        });
        if(android.os.Build.VERSION.SDK_INT>=30){
            browser.setOnApplyWindowInsetsListener((view,window)->{
                android.graphics.Insets i=window.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                view.setPadding(i.left,i.top,i.right,i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(browser);
        browser.loadUrl(PAGE);
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==12&&picker!=null){
            Uri file=result==RESULT_OK&&data!=null?data.getData():null;
            picker.onReceiveValue(file!=null&&"content".equals(file.getScheme())?new Uri[]{file}:null);
            picker=null;
        }
    }
    @Override public void onBackPressed(){
        browser.evaluateJavascript("phoneBack()",result->{
            if(!"true".equals(result))super.onBackPressed();
        });
    }
    @Override protected void onPause(){browser.evaluateJavascript("document.querySelector('video').pause()",null);super.onPause();}
    @Override protected void onDestroy(){browser.destroy();super.onDestroy();}
}
