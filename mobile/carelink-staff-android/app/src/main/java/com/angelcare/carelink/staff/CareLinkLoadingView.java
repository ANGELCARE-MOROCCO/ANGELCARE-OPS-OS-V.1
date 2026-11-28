package com.angelcare.carelink.staff;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.*;
import android.view.View;
import android.view.animation.LinearInterpolator;
public final class CareLinkLoadingView extends View {
 private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
 private final int[] colors={0xff32a879,0xff2583cf,0xfff3b638,0xffcc458b};
 private ValueAnimator animator;
 private float phase;
 public CareLinkLoadingView(Context c){super(c);setContentDescription("Loading... please wait");setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);}
 public void start(){if(animator!=null)return;animator=ValueAnimator.ofFloat(0,1);animator.setDuration(1200);animator.setRepeatCount(ValueAnimator.INFINITE);animator.setInterpolator(new LinearInterpolator());animator.addUpdateListener(a->{phase=(Float)a.getAnimatedValue();invalidate();});animator.start();}
 public void stop(){if(animator!=null){animator.cancel();animator=null;}phase=0;invalidate();}
 @Override protected void onDetachedFromWindow(){stop();super.onDetachedFromWindow();}
 @Override protected void onDraw(Canvas c){super.onDraw(c);float density=getResources().getDisplayMetrics().density;float scale=Math.min(density,getWidth()/248f);float center=getWidth()/2f;float top=getHeight()/2f-27*scale;float size=32*scale,gap=13*scale,left=center-(size*4+gap*3)/2;
  for(int i=0;i<4;i++){double t=(phase-i*.19+1)%1;float hop=(float)(t<.42?Math.sin(Math.PI*t/.42):0);float x=left+i*(size+gap);float y=top-hop*9*scale;paint.setColor(colors[i]);paint.setAlpha((int)(28*hop));c.drawOval(x+4*scale,top+size+2*scale,x+size-4*scale,top+size+8*scale,paint);paint.setAlpha(255);c.drawRoundRect(x,y,x+size,y+size,9*scale,9*scale,paint);}
  paint.setColor(0xff06285e);paint.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));paint.setTextSize(16*scale);paint.setTextAlign(Paint.Align.CENTER);c.drawText("Loading... please wait",center,top+size+29*scale,paint);
 }
}
