import { Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class QrVerifierService {

  private _intervalId: number | undefined;

  public get intervalId(): number | undefined {
    return this._intervalId;
  }

  private set intervalId(value: number | undefined) {
    this._intervalId = value;
  }

  private fetchServer(thePopup:Window, state:string, path:string, handler: (response: Response) => void):void {
    // Ask for a dynamic callback validation
    const newUrl = new URL(window.location.href);
    const callback = newUrl.origin

    fetch(`${environment.BASE_URL}${path}?state=${state}&callback_url=${callback}`).then(
      (response) =>{
        if (response.status === 400 || response.status === 500) {
          this.stopChecking(thePopup)
          return
        } else if (response.status === 401) {
          return
        }

        this.stopChecking(thePopup)
        thePopup.close()
        handler(response)
      })
      .catch(() => {
        this.stopChecking(thePopup)
      })
  }

  private poll(qrWindow: Window | null, state: string, path: string, cb: (response: Response) => void): void {
    if (qrWindow == null) {
      return
    }

    const interval = () => {
      this.fetchServer(qrWindow, state, path, cb)
    }

    this.intervalId = window.setInterval(interval, 1000, qrWindow, state);
    window.setTimeout((popup:Window)=>{this.stopChecking(popup)}, 45000, qrWindow)
  }

  launchPopup(url:string, _title:string, _w:number, _h:number) {
    const newWindow = window.open(url, '_blank')
    newWindow?.focus()
    return newWindow;
  }

  pollCertCredential(qrWindow: Window | null, state: string): Promise<unknown> {
    return new Promise((resolve) => {
      this.poll(qrWindow, state, environment.SIOP_INFO.pollCertPath, async (resp: Response) => {
        const data = await resp.json()
        resolve(data)
      })
    })
  }

  pollServer(qrWindow: Window | null, state: string): void {
    this.poll(qrWindow, state, environment.SIOP_INFO.pollPath, () => {
      window.location.replace('/?token=local')
    })
  }

  stopChecking(thePopup:Window){
    if(this.intervalId != undefined){
      if(!thePopup.closed){
        thePopup.close()
      }

      clearInterval(this.intervalId)
      this.intervalId=undefined
    }
  }
}
