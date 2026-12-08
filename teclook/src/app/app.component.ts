import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { ScrollRestoreService } from './core/scroll-restore.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  title = 'teclook';

  private readonly scrollRestore = inject(ScrollRestoreService);

  constructor() {
    this.scrollRestore.init();
  }
}
